"""Step 1: find candidate papers in OpenAlex.

Three query families, each run year by year (2016-2026):
  aws_phrases        full-text search (stemmed) on AWS service / programme phrases
  aws_phrases_exact  exact search on "AWS + word" phrases ("on AWS", "AWS cloud"...)
  aws_bare     random sample (~2,000) of works with the bare acronym "AWS" only,
               false friends excluded: used to measure what the phrases miss
  aws_funder   works that OpenAlex lists as funded by Amazon Web Services
  aws_theses   random sample (~1,000) of dissertations with the AWS phrases ("beyond papers")
  mturk        Mechanical Turk (NOT run by default; only flagged in AWS candidates)

Usage:
    python code/harvest_openalex.py --sample 20     # test run: 20 random works per year and query
    python code/harvest_openalex.py --full          # complete harvest (cursor paging, resumable)

Outputs:
    data/raw/openalex/<query>/<year>.jsonl.gz   raw records (not versioned)
    data/interim/candidates.parquet             one row per work, flattened
"""

import argparse
import datetime as dt
import gzip
import hashlib
import json
import time
from pathlib import Path

import pandas as pd
import requests

import config

API = "https://api.openalex.org/works"
TYPES = "type:article|preprint|conference-paper"  # team decision: conference papers included
THESIS_TYPES = "type:dissertation"
RAW = config.DATA / "raw" / "openalex"
OUT = config.DATA / "interim" / "candidates.parquet"


def any_of(phrases):
    return "(" + " OR ".join(f'"{p}"' for p in phrases) + ")"


QUERIES = {
    # Full harvest.
    "aws_phrases": "fulltext.search:" + any_of(config.ALL_PHRASES),
    "aws_phrases_exact": "fulltext.search.exact:" + any_of(config.EXACT_PHRASES),
    "aws_funder": "funders.id:" + "|".join(config.AWS_FUNDER_IDS),
    "mturk": "fulltext.search:" + any_of(config.MTURK_PHRASES),
    # Sample only: bare "AWS" in works that no AWS phrase found, minus common false friends.
    "aws_bare": (f'fulltext.search.exact:"{config.BARE_ACRONYM}"'
                 f" AND NOT {any_of(config.BARE_EXCLUDE)} AND NOT {any_of(config.EXACT_PHRASES)},"
                 f"fulltext.search:NOT {any_of(config.ALL_PHRASES)}"),
}
# Bare "AWS" works that the false-friend exclusion removed (small sample: measures that loss).
QUERIES["aws_bare_ff"] = (f'fulltext.search.exact:"{config.BARE_ACRONYM}" AND {any_of(config.BARE_EXCLUDE)}'
                          f" AND NOT {any_of(config.EXACT_PHRASES)},"
                          f"fulltext.search:NOT {any_of(config.ALL_PHRASES)}")
# Theses ("beyond papers"): same AWS phrases, dissertations only, random sample.
QUERIES["aws_theses"] = QUERIES["aws_phrases"]
QUERY_TYPES = {"aws_theses": THESIS_TYPES}
SAMPLE_ONLY = {"aws_bare": config.BARE_SAMPLE_PER_YEAR, "aws_bare_ff": config.BARE_FF_SAMPLE_PER_YEAR,
               "aws_theses": config.THESES_SAMPLE_PER_YEAR}


def get(params: dict) -> dict:
    params = {**params, "mailto": config.MAILTO}
    if config.API_KEY:
        params["api_key"] = config.API_KEY
    last = ""
    for attempt in range(8):
        try:
            r = requests.get(API, params=params, headers={"User-Agent": config.USER_AGENT}, timeout=120)
        except (requests.ConnectionError, requests.Timeout) as e:
            last = repr(e)
            time.sleep(min(120, 2 ** attempt))
            continue
        if r.status_code in (429, 500, 502, 503, 504):
            last = f"{r.status_code} {r.text[:200]}"
            time.sleep(min(120, 2 ** attempt))
            continue
        if r.status_code == 401 and "api_key" in params:
            # A key OpenAlex rejects (expired, mistyped secret): the free polite pool still answers.
            print("OpenAlex rejected the API key; continuing without it", flush=True)
            params.pop("api_key")
            continue
        r.raise_for_status()
        return r.json()
    raise RuntimeError(f"OpenAlex failed repeatedly: {last}")


PER_PAGE = 100  # official maximum
LOG = config.DATA / "sizing" / "harvest_log.csv"


def log_population(query: str, year: int, population: int, saved: int, sample: int | None, seed: int) -> None:
    """Population size per year and query: needed to weight the bare-acronym sample."""
    new = not LOG.exists()
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open("a", encoding="utf-8") as f:
        if new:
            f.write("query,year,population,saved,sample,seed,date,method_version\n")
        f.write(f"{query},{year},{population},{saved},{sample or ''},{seed if sample else ''},"
                f"{dt.date.today().isoformat()},{config.METHOD_VERSION}\n")


def query_filter(query: str, year: int) -> str:
    return f"{QUERIES[query]},publication_year:{year},{QUERY_TYPES.get(query, TYPES)}"


def raw_path(query: str, year: int, sample: int | None, seed: int = 42) -> Path:
    """The file name carries a hash of the exact filter (and sample size/seed), so a cached
    harvest made with an older query is never silently reused."""
    key = f"{query_filter(query, year)}|{sample}|{seed if sample else ''}"
    tag = hashlib.sha1(key.encode()).hexdigest()[:8]
    return RAW / query / f"{year}{'_sample' if sample else ''}_{tag}.jsonl.gz"


def harvest_year(query: str, year: int, sample: int | None, seed: int) -> Path:
    out = raw_path(query, year, sample, seed)
    if out.exists():  # resumable: a finished year is never fetched twice (frozen list of works)
        return out
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix(".part")
    flt = query_filter(query, year)
    n, population = 0, None
    with gzip.open(tmp, "wt", encoding="utf-8") as f:
        if sample:
            page = 1
            while n < sample:
                data = get({"filter": flt, "sample": sample, "seed": seed,
                            "per-page": PER_PAGE, "page": page})
                population = population or data["meta"].get("count")
                if not data["results"]:
                    break
                for w in data["results"]:
                    f.write(json.dumps(w) + "\n")
                    n += 1
                page += 1
        else:
            cursor = "*"
            while cursor:
                data = get({"filter": flt, "cursor": cursor, "per-page": PER_PAGE})
                population = population or data["meta"].get("count")
                for w in data["results"]:
                    f.write(json.dumps(w) + "\n")
                    n += 1
                cursor = data["meta"].get("next_cursor")
                time.sleep(0.1)
    if sample:  # the sampled population size is the count without sampling
        population = get({"filter": flt, "per-page": 1})["meta"]["count"]
    tmp.rename(out)
    log_population(query, year, population or 0, n, sample, seed)
    print(f"{query:18s} {year}: {n:>6,} works (population {population:,})")
    return out


def flatten(w: dict, query: str) -> dict:
    auth = w.get("authorships") or []
    first = next((a for a in auth if a.get("author_position") == "first"), auth[0] if auth else {})
    last = next((a for a in auth if a.get("author_position") == "last"), auth[-1] if auth else {})

    def insts(a, key):
        vals = [i.get(key) for i in (a.get("institutions") or [])[:2] if i.get(key)]
        return "; ".join(dict.fromkeys(vals))

    topic = w.get("primary_topic") or {}
    src = ((w.get("primary_location") or {}).get("source")) or {}
    locs = w.get("locations") or []
    ids = w.get("ids") or {}
    names = [(a.get("author") or {}).get("display_name") for a in auth]
    return {
        "openalex_id": w["id"].rsplit("/", 1)[-1],
        "doi": w.get("doi"),
        "title": w.get("title"),
        "publication_date": w.get("publication_date"),
        "year": w.get("publication_year"),
        "type": w.get("type"),
        "language": w.get("language"),
        "first_author": (first.get("author") or {}).get("display_name"),
        "first_author_affiliation": insts(first, "display_name"),
        "first_author_country": insts(first, "country_code"),
        "first_author_institution_type": insts(first, "type"),
        "first_author_ror": insts(first, "ror"),
        "last_author": (last.get("author") or {}).get("display_name"),
        "last_author_affiliation": insts(last, "display_name"),
        "last_author_country": insts(last, "country_code"),
        "last_author_institution_type": insts(last, "type"),
        "authors": "; ".join(n for n in names[:15] if n) + (" …" if len(names) > 15 else ""),
        "field": " > ".join(
            (topic.get(k) or {}).get("display_name", "") for k in ("domain", "field", "subfield")
        ) if topic else None,
        "funders": "; ".join(f.get("display_name", "") for f in (w.get("funders") or [])),
        "funder_ids": "; ".join(f.get("id", "").rsplit("/", 1)[-1] for f in (w.get("funders") or [])),
        "venue": src.get("display_name"),
        "venue_type": src.get("type"),
        "publisher": src.get("host_organization_name"),
        "also_on_preprint_server": any(
            ((l.get("source") or {}).get("type") == "repository") for l in locs
        ) and src.get("type") != "repository",
        "oa_status": (w.get("open_access") or {}).get("oa_status"),
        "pmid": ids.get("pmid"),
        "pmcid": ids.get("pmcid"),
        "pdf_urls": json.dumps([l["pdf_url"] for l in locs if l.get("pdf_url")]),
        "landing_urls": json.dumps([l["landing_page_url"] for l in locs if l.get("landing_page_url")]),
        "openalex_has_fulltext": w.get("has_fulltext"),
        "found_with": query,
    }


def sample_size(query: str, sample_run: int | None) -> int | None:
    if query in SAMPLE_ONLY:
        return min(sample_run, SAMPLE_ONLY[query]) if sample_run else SAMPLE_ONLY[query]
    return sample_run


def build_table(sample_run: int | None, queries: list[str], years: list[int], seed: int) -> pd.DataFrame:
    rows = []
    for query in queries:
        for year in years:
            path = raw_path(query, year, sample_size(query, sample_run), seed)
            if not path.exists():
                continue
            with gzip.open(path, "rt", encoding="utf-8") as f:
                rows += [flatten(json.loads(line), query) for line in f]
    df = pd.DataFrame(rows)
    # One row per work; keep every query family that found it.
    found = df.groupby("openalex_id")["found_with"].agg(lambda s: "; ".join(sorted(set(s))))
    df = df.drop_duplicates("openalex_id").drop(columns="found_with").merge(found, on="openalex_id")
    df["date_retrieved"] = dt.date.today().isoformat()
    df["method_version"] = config.METHOD_VERSION
    return df


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--sample", type=int, help="random works per year and query (test run)")
    g.add_argument("--full", action="store_true", help="complete harvest")
    p.add_argument("--seed", type=int, default=42)
    p.add_argument("--years", nargs="*", type=int, default=config.YEARS)
    # "mturk" is not harvested by default (team decision): Mechanical Turk is only
    # flagged inside AWS candidates. Add it with --queries ... mturk if needed.
    p.add_argument("--queries", nargs="*", default=[q for q in QUERIES if q != "mturk"])
    a = p.parse_args()

    if not config.API_KEY:
        raise SystemExit("Set OPENALEX_API_KEY in .env")
    for query in a.queries:
        for year in a.years:
            harvest_year(query, year, sample_size(query, a.sample), a.seed)

    df = build_table(a.sample, a.queries, a.years, a.seed)
    out = OUT.with_name("candidates_sample.parquet") if a.sample else OUT
    out.parent.mkdir(parents=True, exist_ok=True)
    df.to_parquet(out, index=False)
    print(f"{len(df):,} unique works -> {out}")


if __name__ == "__main__":
    main()
