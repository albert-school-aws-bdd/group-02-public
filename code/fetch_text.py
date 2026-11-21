"""Step 2: get the open full text of each candidate, legally and politely.

Sources tried for one work, in order (first text that really mentions AWS/Amazon wins):
  1. PMC open-access XML from the AWS Open Data bucket pmc-oa-opendata (PMCID from OpenAlex,
     or from a batch DOI->PMCID lookup in Europe PMC); Europe PMC full text as fallback
  2. Springer Nature Open Access API (JATS XML, free key) for Springer / Nature / BMC DOIs
     then open-access PDF links listed by OpenAlex (up to 3)
  3. Unpaywall: every open-access PDF location (by DOI)
  4. Semantic Scholar openAccessPdf (by DOI)
  5. Landing pages (OpenAlex locations): the citation_pdf_url meta tag, if robots allow
  6. arXiv PDF via arxiv.org/pdf — last, in its own single-thread queue (15 s Crawl-delay)
  7. Second pass on failures: CORE full texts (batch DOI lookup, needs a free CORE_API_KEY)

Politeness and rules:
  - honest User-Agent with a contact e-mail;
  - robots.txt checked for EVERY host, including each redirect hop; Crawl-delay honoured;
    robots.txt unreachable or 5xx = everything disallowed (RFC 9309), 4xx = no restrictions;
  - one request at a time per host, many hosts in parallel; 403/202 anti-bot pages are not retried;
  - PDFs are never written to disk. Only the extracted plain text is cached locally in
    data/raw/text/ (not versioned, never shared, deleted after the challenge).

Provenance: every attempt outcome is appended to data/interim/fetch_log.jsonl
(openalex_id, status, source, url, date_read, sha256, n_chars, reasons). The log is the
source of truth: a re-run skips works already logged and never loses where a text came from.

Usage:
    python code/fetch_text.py --input data/interim/candidates_sample.parquet [--retry-failed]
Output:
    data/interim/fetch_status_<input stem>.parquet   (latest log entry per work in the input)
"""

import argparse
import datetime as dt
import gzip
import hashlib
import html
import json
import queue
import re
import threading
import time
import urllib.robotparser
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote, urljoin, urlparse

import pandas as pd
import pymupdf
import requests

import config

TEXT_DIR = config.DATA / "raw" / "text"
import os as _os
# One log per computer (scripts/run_slice.sh sets FETCH_LOG_TAG), so shared logs never collide.
LOG = config.DATA / "interim" / (f"fetch_log_{_os.environ['FETCH_LOG_TAG']}.jsonl"
                                 if _os.environ.get("FETCH_LOG_TAG") else "fetch_log.jsonl")
MAX_BYTES = 30 * 1024 * 1024
MIN_CHARS = 2000
AWS_IN_TEXT = re.compile(r"\bAWS\b|Amazon|Mechanical Turk|\bMTurk\b", re.I)  # MTurk counts as AWS use (AWS, 15 Nov)
DELAY = defaultdict(lambda: 1.0, {"www.ebi.ac.uk": 0.15, "api.semanticscholar.org": 1.1})

session = requests.Session()
session.headers["User-Agent"] = config.USER_AGENT
_host_locks: dict[str, threading.Lock] = defaultdict(threading.Lock)
_last_hit: dict[str, float] = defaultdict(float)
_robots: dict[str, object] = {}
_robots_lock = threading.Lock()
_log_lock = threading.Lock()


# ---------------------------------------------------------------- politeness

class _AllowAll:
    def can_fetch(self, *_):
        return True


class _DenyAll:
    def can_fetch(self, *_):
        return False


def robots_for(host: str):
    with _robots_lock:
        if host in _robots:
            return _robots[host]
    try:
        for attempt in range(3):  # 429 on robots.txt = "come back later", not "disallow"
            r = session.get(f"https://{host}/robots.txt", timeout=20, allow_redirects=True)
            if r.status_code != 429:
                break
            time.sleep(30 * (attempt + 1))
        if r.status_code == 200:
            rp = urllib.robotparser.RobotFileParser()
            rp.parse(r.text.splitlines())
            cd = rp.crawl_delay(config.USER_AGENT)
            if cd:
                DELAY[host] = max(DELAY[host], float(cd))
        elif 400 <= r.status_code < 500 and r.status_code != 429:
            rp = _AllowAll()
        else:
            rp = _DenyAll()
    except requests.RequestException:
        rp = _DenyAll()
    with _robots_lock:
        _robots[host] = rp
    return rp


def polite_get(url: str, max_hops: int = 6):
    """GET with robots.txt + per-host pacing checked at every redirect hop.
    Returns (response or None, reason)."""
    for _ in range(max_hops):
        host = urlparse(url).netloc
        if not host:
            return None, "bad_url"
        if not robots_for(host).can_fetch(config.USER_AGENT, url):
            return None, "robots_disallow"
        with _host_locks[host]:
            wait = DELAY[host] - (time.time() - _last_hit[host])
            if wait > 0:
                time.sleep(wait)
            try:
                r = session.get(url, timeout=60, stream=True, allow_redirects=False)
                if r.is_redirect or r.is_permanent_redirect:
                    nxt = urljoin(url, r.headers.get("Location", ""))
                    r.close()
                else:
                    r._content = r.raw.read(MAX_BYTES + 1, decode_content=True)
                    nxt = None
            except requests.RequestException:
                return None, "network_error"
            finally:
                _last_hit[host] = time.time()
        if nxt is None:
            return r, "ok"
        url = nxt
    return None, "too_many_redirects"


# ---------------------------------------------------------------- text helpers

def pdf_to_text(content: bytes) -> str:
    with pymupdf.open(stream=content, filetype="pdf") as doc:
        return "\n".join(page.get_text() for page in doc)


def xml_to_text(xml: str) -> str:
    """Europe PMC JATS XML -> plain text, keeping section titles as headings."""
    xml = re.sub(r"<title[^>]*>(.*?)</title>", r"\n\n## \1\n", xml, flags=re.S)
    xml = re.sub(r"<ack[^>]*>", "\n\n## Acknowledgements\n", xml)
    xml = re.sub(r"<ref-list[^>]*>", "\n\n## References\n", xml)
    xml = re.sub(r"</(p|sec|ref|title)>", "\n", xml)
    text = html.unescape(re.sub(r"<[^>]+>", " ", xml))
    return re.sub(r"[ \t]+", " ", text)


def _s(v):
    return v if isinstance(v, str) and v else None


def bare_doi(row) -> str | None:
    d = _s(row.doi)
    return d.replace("https://doi.org/", "") if d else None


def arxiv_id(row) -> str | None:
    for u in json.loads(row.pdf_urls) + json.loads(row.landing_urls) + [_s(row.doi) or ""]:
        m = re.search(r"arxiv(?:\.org/(?:abs|pdf)/|\.)(\d{4}\.\d{4,5}|[a-z\-]+/\d{7})", u, re.I)
        if m:
            return m.group(1)
    return None


def try_pdf(url: str):
    r, why = polite_get(url)
    if r is None:
        return None, why
    if r.status_code != 200:
        return None, f"http_{r.status_code}"
    if len(r.content) > MAX_BYTES:
        return None, "too_large"
    if not r.content[:5].startswith(b"%PDF"):
        return None, "not_pdf"
    try:
        return pdf_to_text(r.content), "ok"
    except Exception:
        return None, "pdf_error"


def json_get(url: str) -> dict:
    r, _ = polite_get(url)
    if r is None or r.status_code != 200:
        return {}
    try:
        return json.loads(r.content)
    except ValueError:
        return {}


# ---------------------------------------------------------------- sources (generators of (source, url, text, why))

PMC_S3 = "https://pmc-oa-opendata.s3.amazonaws.com"  # PMC Article Datasets, Registry of Open Data on AWS
PMCID_MAP = config.DATA / "interim" / "pmcid_map_v2.parquet"
_pmcid_by_doi: dict[str, str] = {}


def prefetch_pmcids(df: pd.DataFrame, batch: int = 100) -> None:
    """DOI -> PMCID for all works at once, through the Europe PMC search API (100 DOIs per query,
    respecting its 10 s Crawl-delay). Only answered batches are saved, so a failed batch is retried
    on the next run instead of being remembered as "no PMCID".
    (The NCBI ID converter refuses scripted clients with 403, so it is not used.)"""
    global _pmcid_by_doi
    known = pd.read_parquet(PMCID_MAP) if PMCID_MAP.exists() else pd.DataFrame(columns=["doi", "pmcid"])
    done = set(known.doi)
    dois = sorted({d.lower() for d in (bare_doi(r) for r in df.itertuples()) if d} - done)
    rows, failed = [], 0
    for i in range(0, len(dois), batch):
        chunk = dois[i:i + batch]
        q = " OR ".join(f'DOI:"{d}"' for d in chunk)
        data = json_get("https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=lite"
                        f"&pageSize=1000&query={quote(q)}")
        if "resultList" not in data:
            failed += 1
            continue
        found = {(x.get("doi") or "").lower(): x.get("pmcid") for x in data["resultList"].get("result", [])}
        rows += [{"doi": d, "pmcid": found.get(d)} for d in chunk]
        if len(rows) >= 2000:  # save progress regularly
            known = pd.concat([known, pd.DataFrame(rows)], ignore_index=True); rows = []
            PMCID_MAP.parent.mkdir(parents=True, exist_ok=True); known.to_parquet(PMCID_MAP, index=False)
    if rows:
        known = pd.concat([known, pd.DataFrame(rows)], ignore_index=True)
    PMCID_MAP.parent.mkdir(parents=True, exist_ok=True)
    known.to_parquet(PMCID_MAP, index=False)
    _pmcid_by_doi = {d.lower(): p for d, p in zip(known.doi, known.pmcid) if isinstance(p, str)}
    print(f"PMCID map: {len(_pmcid_by_doi):,} DOIs with a PMCID ({len(dois):,} looked up now"
          + (f", {failed} batches failed and will be retried next run" if failed else "") + ")")


def pmcid_of(row) -> str | None:
    pmc = _s(row.pmcid)
    if pmc:
        pmc = pmc.rsplit("/", 1)[-1]
        return pmc if pmc.upper().startswith("PMC") else "PMC" + pmc
    d = bare_doi(row)
    return _pmcid_by_doi.get(d.lower()) if d else None


def src_europepmc(row):
    pmc = pmcid_of(row)
    if not pmc:
        return
    # 1) PMC open-access article on the AWS Open Data bucket (no crawl delay, JATS XML).
    r, _ = polite_get(f"{PMC_S3}/?list-type=2&prefix={pmc}.")
    keys = re.findall(r"<Key>([^<]+\.xml)</Key>", r.content.decode("utf-8", "ignore")) if r is not None else []
    if keys:
        key = max(keys, key=lambda k: int(re.search(r"\.(\d+)/", k).group(1)))  # latest version
        url = f"{PMC_S3}/{key}"
        r, why = polite_get(url)
        if r is not None and r.status_code == 200 and b"<body" in r.content:
            yield "pmc_s3", url, xml_to_text(r.content.decode("utf-8", "ignore")), "ok"
            return
    # 2) Europe PMC full text (10 s Crawl-delay on www.ebi.ac.uk: only reached when S3 has nothing).
    url = f"https://www.ebi.ac.uk/europepmc/webservices/rest/{pmc}/fullTextXML"
    r, why = polite_get(url)
    if r is not None and r.status_code == 200 and b"<body" in r.content:
        yield "europepmc", url, xml_to_text(r.content.decode("utf-8", "ignore")), "ok"
    else:
        yield "europepmc", url, None, "no_fulltext_xml" if r is not None else why


# DOI prefixes published by Springer Nature (Springer, Nature, BMC, Palgrave, Scientific Reports...).
SPRINGER_PREFIXES = ("10.1007/", "10.1038/", "10.1186/", "10.1140/", "10.1057/", "10.1023/", "10.1365/",
                     "10.1617/", "10.1245/", "10.1208/", "10.1134/", "10.1361/", "10.1186/")


def src_springer(row):
    """Springer Nature Open Access API: full JATS XML for its open-access articles (free key)."""
    doi = bare_doi(row)
    if not (config.SPRINGER_OA_API_KEY and doi and doi.lower().startswith(SPRINGER_PREFIXES)):
        return
    url = f"https://api.springernature.com/openaccess/jats?q=doi:{quote(doi)}&api_key={config.SPRINGER_OA_API_KEY}"
    r, why = polite_get(url)
    if r is not None and r.status_code == 200 and b"<body" in r.content:
        public = f"https://doi.org/{doi}"  # never log the key-bearing URL
        yield "springer_oa", public, xml_to_text(r.content.decode("utf-8", "ignore")), "ok"
    else:
        yield "springer_oa", f"https://doi.org/{doi}", None, why if r is None else f"http_{r.status_code}_or_not_oa"


def src_openalex_pdfs(row):
    for u in [u for u in json.loads(row.pdf_urls) if "arxiv.org" not in u][:3]:
        yield ("oa_pdf", u, *try_pdf(u))


def src_unpaywall(row):
    doi = bare_doi(row)
    if not doi:
        return
    data = json_get(f"https://api.unpaywall.org/v2/{quote(doi)}?email={config.MAILTO}")
    seen = set(json.loads(row.pdf_urls))
    for loc in data.get("oa_locations") or []:
        u = loc.get("url_for_pdf")
        if u and u not in seen and "arxiv.org" not in u:
            seen.add(u)
            yield ("unpaywall", u, *try_pdf(u))


def src_semantic_scholar(row):
    doi = bare_doi(row)
    if not doi:
        return
    data = json_get(f"https://api.semanticscholar.org/graph/v1/paper/DOI:{quote(doi)}?fields=openAccessPdf")
    u = (data.get("openAccessPdf") or {}).get("url")
    if u and "arxiv.org" not in u and "doi.org" not in u:
        yield ("semantic_scholar", u, *try_pdf(u))


META_PDF = re.compile(r'<meta[^>]+name=["\']citation_pdf_url["\'][^>]+content=["\']([^"\']+)', re.I)


def src_landing_pages(row):
    for u in json.loads(row.landing_urls)[:2]:
        if "arxiv.org" in u:
            continue
        r, _ = polite_get(u)
        if r is None or r.status_code != 200:
            continue
        m = META_PDF.search(r.content[:300_000].decode("utf-8", "ignore"))
        if m:
            pdf = urljoin(u, html.unescape(m.group(1)))
            if "arxiv.org" not in pdf:
                yield ("landing_pdf", pdf, *try_pdf(pdf))


ARXIV_MODE = "include"
SOURCES = [src_europepmc, src_springer, src_openalex_pdfs, src_unpaywall, src_semantic_scholar, src_landing_pages]


# ---------------------------------------------------------------- one work

def accept(text) -> bool:
    return bool(text) and len(text) >= MIN_CHARS


def save(row, text, source, url) -> dict:
    TEXT_DIR.mkdir(parents=True, exist_ok=True)
    with gzip.open(TEXT_DIR / f"{row.openalex_id}.txt.gz", "wt", encoding="utf-8") as f:
        f.write(text)
    return entry(row, "ok", source, url, text=text)


def entry(row, status, source=None, url=None, reasons=None, text=None) -> dict:
    return {
        "openalex_id": row.openalex_id, "status": status, "text_source": source, "text_url": url,
        "date_read": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "sha256": hashlib.sha256(text.encode("utf-8")).hexdigest() if text else None,
        "n_chars": len(text) if text else 0, "reasons": reasons, "method_version": config.METHOD_VERSION,
    }


def fetch_main(row, arxiv_q) -> dict | None:
    """All sources except arXiv. Returns a log entry, or None if the work went to the arXiv queue."""
    reasons, fallback = [], None
    for src in SOURCES:
        for source, url, text, why in src(row):
            if accept(text) and AWS_IN_TEXT.search(text):
                return save(row, text, source, url)
            if accept(text):
                fallback = fallback or (source, url, text)
                reasons.append(f"{source}:no_aws_in_text")
            else:
                reasons.append(f"{source}:{why if text is None else 'too_short'}")
    aid = arxiv_id(row) if ARXIV_MODE != "skip" else None
    if aid:
        if fallback:  # keep the fallback text so a restart does not lose it
            save(row, fallback[2], fallback[0], fallback[1])
        write_log({**entry(row, "pending_arxiv", reasons="; ".join(reasons)),
                   "fallback_source": fallback[0] if fallback else None,
                   "fallback_url": fallback[1] if fallback else None})
        arxiv_q.put((row, aid, reasons, fallback))
        return None
    return finish_failed(row, reasons, fallback)


def finish_failed(row, reasons, fallback) -> dict:
    if fallback:  # a real text was read but it never names AWS / Amazon (e.g. stemming match)
        source, url, text = fallback
        e = save(row, text, source, url)
        e["status"], e["reasons"] = "text_without_aws", "; ".join(reasons)
        return e
    status = "no_open_fulltext" if not reasons or all(r.endswith("no_pdf") for r in reasons) \
        else "download_failed"
    return entry(row, status, reasons="; ".join(reasons) or "no_open_location")


def fetch_arxiv(row, aid, reasons, fallback) -> dict:
    url = f"https://arxiv.org/pdf/{aid}"
    text, why = try_pdf(url)
    if accept(text) and AWS_IN_TEXT.search(text):
        return save(row, text, "arxiv", url)
    reasons.append(f"arxiv:{why if text is None else 'no_aws_in_text'}")
    return finish_failed(row, reasons, fallback or ((("arxiv", url, text)) if accept(text) else None))


# ---------------------------------------------------------------- second pass: CORE

def all_logs() -> pd.DataFrame:
    """Every fetch log we have: this computer's logs and the logs shared by the team (data/shared/*/)."""
    files = sorted((config.DATA / "interim").glob("fetch_log*.jsonl")) + sorted((config.DATA / "shared").glob("*/fetch_log.jsonl"))
    rows = [json.loads(x) for f in files for x in f.open(encoding="utf-8") if x.strip()]
    return pd.DataFrame(rows, columns=None if rows else ["openalex_id", "status", "date_read"])


def core_pass(df: pd.DataFrame, batch: int = 10, log: pd.DataFrame | None = None) -> None:
    """Works whose last status is a failure: look them up in CORE by DOI (10 per request)
    and keep CORE's full text when it is long enough and names AWS / Amazon."""
    if not config.CORE_API_KEY:
        print("CORE pass skipped: no CORE_API_KEY in .env")
        return
    log = read_log() if log is None else log
    if not len(log):
        return
    log = log[log.status != "pending_arxiv"]
    if "date_read" in log:  # several logs: the latest reading of each work wins
        log = log.sort_values("date_read", kind="stable")
    last = log.drop_duplicates("openalex_id", keep="last").set_index("openalex_id").status
    failed = df[df.openalex_id.map(last).isin(["download_failed", "no_open_fulltext", "error"])]
    failed = failed[failed.doi.notna()]
    by_doi = {bare_doi(r).lower(): r for r in failed.itertuples()}
    dois = list(by_doi)
    headers = {"Authorization": f"Bearer {config.CORE_API_KEY}", "User-Agent": config.USER_AGENT}
    recovered = 0
    for i in range(0, len(dois), batch):
        chunk = dois[i:i + batch]
        q = " OR ".join(f'doi:"{d}"' for d in chunk)
        for attempt in range(5):
            try:
                r = session.get("https://api.core.ac.uk/v3/search/works/", params={"q": q, "limit": 50},
                                headers=headers, timeout=90)
            except requests.RequestException:
                time.sleep(10 * (attempt + 1))
                continue
            if r.status_code == 429:  # CORE rate limit: wait until the window resets
                time.sleep(60)
                continue
            break
        if r.status_code != 200:
            print(f"CORE error {r.status_code}: {r.text[:120]}")
            continue
        for w in r.json().get("results", []):
            row = by_doi.pop((w.get("doi") or "").lower(), None)
            text = w.get("fullText") or ""
            if row is not None and accept(text) and AWS_IN_TEXT.search(text):
                url = (w.get("links") or [{}])[0].get("url") or w.get("downloadUrl") or f"https://core.ac.uk/works/{w.get('id')}"
                write_log(save(row, text, "core", url))
                recovered += 1
        time.sleep(1.0)
    print(f"CORE pass: {len(dois):,} failed works looked up, {recovered:,} texts recovered")


# ---------------------------------------------------------------- run

def write_log(e: dict) -> None:
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with _log_lock, LOG.open("a", encoding="utf-8") as f:
        f.write(json.dumps(e) + "\n")


def read_log() -> pd.DataFrame:
    if not LOG.exists():
        return pd.DataFrame(columns=["openalex_id", "status"])
    return pd.DataFrame([json.loads(x) for x in LOG.open(encoding="utf-8") if x.strip()])


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", required=True)
    p.add_argument("--workers", type=int, default=16)
    p.add_argument("--retry-failed", action="store_true", help="retry works whose last status is not ok")
    p.add_argument("--years", nargs="*", type=int, help="only these publication years")
    p.add_argument("--slice", help="k/n: this computer takes the k-th of n random slices (all years mixed, "
                                   "so a late computer never leaves whole years missing), e.g. 1/6")
    p.add_argument("--arxiv", choices=["include", "skip", "only"], default="include",
                   help="arXiv allows ONE connection: run it on a single computer ('include' or 'only'); "
                        "every other computer uses 'skip'")
    p.add_argument("--core-from-shared", action="store_true",
                   help="only run the CORE second pass, on every failure found in the team's shared logs")
    a = p.parse_args()
    if a.core_from_shared:
        core_pass(pd.read_parquet(a.input), log=all_logs())
        return
    global ARXIV_MODE
    ARXIV_MODE = a.arxiv

    df = pd.read_parquet(a.input)
    if a.years:
        df = df[df.year.isin(a.years)]
    if a.slice:
        k, n = (int(x) for x in a.slice.split("/"))
        h = df.openalex_id.map(lambda i: int(hashlib.sha1(i.encode()).hexdigest(), 16) % n)
        df = df[h == k - 1].sample(frac=1, random_state=k)  # random order: a partial run is still a sample
    has_arxiv = df.apply(lambda r: arxiv_id(r) is not None, axis=1)
    if a.arxiv == "only":      # the arXiv computer handles every work that has an arXiv copy
        df = df[has_arxiv]
    elif a.arxiv == "skip":    # other computers leave those works to the arXiv computer
        df = df[~has_arxiv]
    slice_ids = set(df.openalex_id)
    prefetch_pmcids(df)
    log = read_log()
    arxiv_q: queue.Queue = queue.Queue()
    if len(log):
        last = log.drop_duplicates("openalex_id", keep="last").set_index("openalex_id")
        # Works interrupted while waiting for arXiv go straight back to the arXiv queue.
        pend = last[last.status == "pending_arxiv"]
        for row in df[df.openalex_id.isin(pend.index)].itertuples():
            p = pend.loc[row.openalex_id]
            fb = None
            if isinstance(p.get("fallback_source"), str) and (TEXT_DIR / f"{row.openalex_id}.txt.gz").exists():
                with gzip.open(TEXT_DIR / f"{row.openalex_id}.txt.gz", "rt", encoding="utf-8") as f:
                    fb = (p["fallback_source"], p["fallback_url"], f.read())
            arxiv_q.put((row, arxiv_id(row), (p.reasons or "").split("; "), fb))
        status = last.status
        done = set(status.index) if not a.retry_failed else set(status[status == "ok"].index)
        df = df[~df.openalex_id.isin(done)]
    print(f"{len(df):,} works to fetch, {arxiv_q.qsize():,} resumed in the arXiv queue")

    stop = threading.Event()

    def arxiv_worker():  # single thread: arXiv asks for one connection and 15 s between requests
        while not (stop.is_set() and arxiv_q.empty()):
            try:
                item = arxiv_q.get(timeout=2)
            except queue.Empty:
                continue
            try:
                write_log(fetch_arxiv(*item))
            except Exception as e:
                write_log(entry(item[0], "error", reasons=repr(e)[:200]))

    t = threading.Thread(target=arxiv_worker, daemon=True)
    t.start()

    def job(row):
        try:
            e = fetch_main(row, arxiv_q)
        except Exception as ex:  # one bad record must never stop the run
            e = entry(row, "error", reasons=repr(ex)[:200])
        if e:
            write_log(e)

    with ThreadPoolExecutor(a.workers) as pool:
        for i, _ in enumerate(pool.map(job, df.itertuples()), 1):
            if i % 100 == 0:
                print(f"{i:,}/{len(df):,} main sources done, {arxiv_q.qsize():,} waiting for arXiv", flush=True)
    stop.set()
    t.join()
    if a.arxiv != "only":
        core_pass(pd.read_parquet(a.input).query("openalex_id in @slice_ids"))

    stem = a.input.rsplit("/", 1)[-1].replace(".parquet", "")
    ids = set(pd.read_parquet(a.input).openalex_id)  # every work of the input, whichever run fetched it
    res = read_log()
    res = res[res.status != "pending_arxiv"].drop_duplicates("openalex_id", keep="last")
    res = res[res.openalex_id.isin(ids)]
    (config.DATA / "interim").mkdir(parents=True, exist_ok=True)
    res.to_parquet(config.DATA / "interim" / f"fetch_status_{stem}.parquet", index=False)
    print(res.status.value_counts().to_string())
    print(res.text_source.value_counts().to_string())


if __name__ == "__main__":
    main()
