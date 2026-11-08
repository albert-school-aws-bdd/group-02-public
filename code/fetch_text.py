"""Step 2: get the open full text of each candidate.

Order of sources for one work (first that succeeds wins):
  1. Europe PMC full-text XML (if the work has a PMCID)
  2. arXiv PDF via arxiv.org/pdf (allowed by robots.txt, 15 s Crawl-delay honoured)
  3. Open-access PDF links listed by OpenAlex (up to 3)
  4. Unpaywall best open-access PDF (by DOI)

Politeness: honest User-Agent with a contact e-mail, robots.txt respected,
one request at a time per domain with a pause, many domains in parallel.
PDFs are never written to disk; only the extracted plain text is cached
locally in data/raw/text/ (not versioned, never shared).

Usage:
    python code/fetch_text.py --input data/interim/candidates_sample.parquet
Output:
    data/interim/fetch_status_<input stem>.parquet   one row per work
"""

import argparse
import gzip
import io
import json
import re
import threading
import time
import urllib.robotparser
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urlparse

import pandas as pd
import pymupdf
import requests

import config

TEXT_DIR = config.DATA / "raw" / "text"
MAX_BYTES = 30 * 1024 * 1024
MIN_CHARS = 2000
DELAY = defaultdict(lambda: 1.0, {"www.ebi.ac.uk": 0.15})  # raised by robots.txt Crawl-delay

session = requests.Session()
session.headers["User-Agent"] = config.USER_AGENT
_domain_locks: dict[str, threading.Lock] = defaultdict(threading.Lock)
_last_hit: dict[str, float] = defaultdict(float)
_robots: dict[str, urllib.robotparser.RobotFileParser | None] = {}
_robots_lock = threading.Lock()


def allowed(url: str) -> bool:
    host = urlparse(url).netloc
    with _robots_lock:
        if host not in _robots:
            rp = urllib.robotparser.RobotFileParser()
            try:
                r = session.get(f"https://{host}/robots.txt", timeout=15)
                rp.parse(r.text.splitlines() if r.status_code == 200 else [])
            except requests.RequestException:
                rp.parse([])
            _robots[host] = rp
            cd = rp.crawl_delay(config.USER_AGENT)
            if cd:
                DELAY[host] = max(DELAY[host], float(cd))
    return _robots[host].can_fetch(config.USER_AGENT, url)


def polite_get(url: str, **kw) -> requests.Response | None:
    host = urlparse(url).netloc
    if not allowed(url):
        return None
    with _domain_locks[host]:  # one request at a time per domain
        wait = DELAY[host] - (time.time() - _last_hit[host])
        if wait > 0:
            time.sleep(wait)
        try:
            r = session.get(url, timeout=60, stream=True, allow_redirects=True, **kw)
            data = r.raw.read(MAX_BYTES + 1, decode_content=True)
            r._content = data
        except requests.RequestException:
            r = None
        finally:
            _last_hit[host] = time.time()
    return r


def pdf_to_text(content: bytes) -> str:
    with pymupdf.open(stream=content, filetype="pdf") as doc:
        return "\n".join(page.get_text() for page in doc)


def xml_to_text(xml: str) -> str:
    """Europe PMC JATS XML -> plain text, keeping section titles as headings."""
    xml = re.sub(r"<title[^>]*>(.*?)</title>", r"\n\n## \1\n", xml, flags=re.S)
    xml = re.sub(r"<ack[^>]*>", "\n\n## Acknowledgements\n", xml)
    xml = re.sub(r"<ref-list[^>]*>", "\n\n## References\n", xml)
    xml = re.sub(r"</(p|sec|ref)>", "\n", xml)
    text = re.sub(r"<[^>]+>", " ", xml)
    return re.sub(r"[ \t]+", " ", text)


def arxiv_id(row) -> str | None:
    for u in json.loads(row.pdf_urls) + json.loads(row.landing_urls) + [_s(row.doi) or ""]:
        m = re.search(r"arxiv(?:\.org/(?:abs|pdf)/|\.)(\d{4}\.\d{4,5}|[a-z\-]+/\d{7})", u, re.I)
        if m:
            return m.group(1)
    return None


def try_pdf(url: str):
    r = polite_get(url)
    if r is None:
        return None, "robots_disallow"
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


def _s(v):
    return v if isinstance(v, str) and v else None


def fetch_one(row) -> dict:
    try:
        return _fetch_one(row)
    except Exception as e:  # one bad record must never stop the run
        return {"openalex_id": row.openalex_id, "status": "error", "text_source": None,
                "text_url": None, "n_chars": 0, "reasons": repr(e)[:200]}


def _fetch_one(row) -> dict:
    out = TEXT_DIR / f"{row.openalex_id}.txt.gz"
    if out.exists():
        return {"openalex_id": row.openalex_id, "status": "ok", "text_source": "cache",
                "text_url": None, "n_chars": None, "reasons": None}
    attempts = []
    if _s(row.pmcid):
        pmc = row.pmcid.rsplit("/", 1)[-1]
        if not pmc.upper().startswith("PMC"):
            pmc = "PMC" + pmc
        attempts.append(("europepmc", f"https://www.ebi.ac.uk/europepmc/webservices/rest/{pmc}/fullTextXML"))
    aid = arxiv_id(row)
    if aid:
        attempts.append(("arxiv", f"https://arxiv.org/pdf/{aid}"))  # robots: /pdf allowed, 15 s delay
    for u in json.loads(row.pdf_urls)[:3]:
        if "arxiv.org" not in u:
            attempts.append(("oa_pdf", u))

    reasons = []
    for source, url in attempts:
        if source == "europepmc":
            r = polite_get(url)
            if r is not None and r.status_code == 200 and b"<body" in r.content:
                text, why = xml_to_text(r.content.decode("utf-8", "ignore")), "ok"
            else:
                text, why = None, "no_fulltext_xml"
        else:
            text, why = try_pdf(url)
        if text and len(text) >= MIN_CHARS:
            return save(row, text, source, url)
        reasons.append(f"{source}:{why if text is None else 'too_short'}")

    if _s(row.doi):  # last resort: Unpaywall
        r = polite_get(f"https://api.unpaywall.org/v2/{row.doi.replace('https://doi.org/', '')}"
                       f"?email={config.MAILTO}")
        loc = (r.json().get("best_oa_location") or {}) if r is not None and r.status_code == 200 else {}
        url = loc.get("url_for_pdf")
        if url:
            text, why = try_pdf(url)
            if text and len(text) >= MIN_CHARS:
                return save(row, text, "unpaywall", url)
            reasons.append(f"unpaywall:{why}")
        else:
            reasons.append("unpaywall:no_pdf")

    status = "no_open_fulltext" if not attempts and "unpaywall:no_pdf" in reasons else "download_failed"
    return {"openalex_id": row.openalex_id, "status": status, "text_source": None,
            "text_url": None, "n_chars": 0, "reasons": "; ".join(reasons)}


def save(row, text, source, url) -> dict:
    TEXT_DIR.mkdir(parents=True, exist_ok=True)
    with gzip.open(TEXT_DIR / f"{row.openalex_id}.txt.gz", "wt", encoding="utf-8") as f:
        f.write(text)
    return {"openalex_id": row.openalex_id, "status": "ok", "text_source": source,
            "text_url": url, "n_chars": len(text), "reasons": None}


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", required=True)
    p.add_argument("--workers", type=int, default=16)
    a = p.parse_args()

    df = pd.read_parquet(a.input)
    results = []
    with ThreadPoolExecutor(a.workers) as pool:
        futures = [pool.submit(fetch_one, row) for row in df.itertuples()]
        for i, fut in enumerate(as_completed(futures), 1):
            results.append(fut.result())
            if i % 25 == 0:
                print(f"{i}/{len(df)}")
    res = pd.DataFrame(results)
    stem = a.input.rsplit("/", 1)[-1].replace(".parquet", "")
    out = config.DATA / "interim" / f"fetch_status_{stem}.parquet"
    res.to_parquet(out, index=False)
    print(res.status.value_counts().to_string())
    print(res.text_source.value_counts().to_string())


if __name__ == "__main__":
    main()
