"""Weekly refresh: add the papers OpenAlex indexed since the last run, read them, rebuild, publish.

Run by .github/workflows/refresh.yml every Monday (or by hand: `python code/refresh.py`). Same steps and
same rules as the main pipeline, only on the new works:

  1. harvest  re-scan the recent publication years with the full query families and keep the works that
              are not yet candidates (OpenAlex adds papers late, so recent years keep growing);
  2. fetch    legal open full texts of those works (code/fetch_text.py, arXiv included);
  3. extract  passages around AWS / Mechanical Turk terms (code/extract_mentions.py), shared like a slice;
  4. read     AI reading of the new passages with the written method (skills/aws-paper-reader/SKILL.md),
              headless Claude Haiku, checked verbatim by code/reading_batches.py;
  5. build    inventory, website data, insights and quality report;
  6. alerts   new confirmed papers -> e-mail digest to the theme subscribers (code/alerts.py).

Committing, pushing and deploying the website are done by the workflow, not here.
Environment: OPENALEX_API_KEY, OPENALEX_MAILTO, ANTHROPIC_API_KEY (reading), RESEND_API_KEY (alerts).

    python code/refresh.py                 # everything
    python code/refresh.py --no-read       # harvest + fetch + extract + build only (no AI reading)
    python code/refresh.py --max-new 50    # cap the number of new works (test run)
"""

import argparse
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import time

import pandas as pd

import config
from harvest_openalex import PER_PAGE, QUERIES, SAMPLE_ONLY, flatten, get, query_filter

CANDIDATES = config.DATA / "candidates" / "candidates_2016_2026.parquet"
STATE = config.DATA / "refresh_state.json"
SITE_STATE = config.ROOT / "dashboard" / "public" / "data" / "refresh.json"  # shown on the Manage page
FULL_FAMILIES = [q for q in QUERIES if q not in SAMPLE_ONLY]  # sampled families stay samples
PY = sys.executable


def run(*args: str, env: dict | None = None) -> None:
    print("$", " ".join(args), flush=True)
    subprocess.run(args, check=True, cwd=config.ROOT, env={**os.environ, **(env or {})})


def harvest(years: list[int], known: set[str], max_new: int | None) -> pd.DataFrame:
    rows = []
    for q in FULL_FAMILIES:
        for y in years:
            cursor, seen = "*", 0
            while cursor:
                data = get({"filter": query_filter(q, y), "cursor": cursor, "per-page": PER_PAGE})
                for w in data["results"]:
                    seen += 1
                    if w["id"].rsplit("/", 1)[-1] not in known:
                        rows.append(flatten(w, q))
                cursor = data["meta"].get("next_cursor")
                time.sleep(0.1)
            print(f"{q:18s} {y}: {seen:,} works scanned", flush=True)
    if not rows:
        return pd.DataFrame()
    df = pd.DataFrame(rows)
    found = df.groupby("openalex_id")["found_with"].agg(lambda s: "; ".join(sorted(set(s))))
    df = df.drop_duplicates("openalex_id").drop(columns="found_with").merge(found, on="openalex_id")
    df["date_retrieved"] = dt.date.today().isoformat()
    df["method_version"] = config.METHOD_VERSION
    return df.head(max_new) if max_new else df


def save_state(state: dict) -> None:
    STATE.write_text(json.dumps(state, indent=1), encoding="utf-8")
    public = {k: state[k] for k in ("last_run", "years_scanned", "new_works", "new_confirmed")}
    SITE_STATE.write_text(json.dumps(public, indent=1), encoding="utf-8")


def confirmed_ids() -> set[str]:
    f = config.ROOT / "dashboard" / "public" / "data" / "papers.json"
    return {p["id"] for p in json.loads(f.read_text(encoding="utf-8"))} if f.exists() else set()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--years", nargs="*", type=int, help="publication years to re-scan (default: last two of config.YEARS)")
    ap.add_argument("--max-new", type=int, help="cap the number of new works (test run)")
    ap.add_argument("--no-read", action="store_true", help="skip the AI reading")
    ap.add_argument("--no-alerts", action="store_true", help="do not send the e-mail alerts")
    ap.add_argument("--readers", type=int, default=4, help="parallel headless readers")
    a = ap.parse_args()

    today = dt.date.today().isoformat()
    tag = f"refresh_{today}"
    years = a.years or config.YEARS[-2:]
    before = confirmed_ids()

    # 1. harvest
    cand = pd.read_parquet(CANDIDATES)
    known = set(cand.openalex_id)
    mt = config.DATA / "candidates" / "candidates_mturk.parquet"
    if mt.exists():
        known |= set(pd.read_parquet(mt, columns=["openalex_id"]).openalex_id)
    new = harvest(years, known, a.max_new)
    print(f"{len(new):,} new works", flush=True)
    state = {"last_run": today, "years_scanned": years, "new_works": len(new), "new_confirmed": 0}
    if new.empty:
        save_state(state)
        return

    # 2-3. fetch + extract, then share like a slice (passages and log only, never texts)
    inp = config.DATA / "interim" / f"{tag}.parquet"
    inp.parent.mkdir(parents=True, exist_ok=True)
    new.to_parquet(inp, index=False)
    env = {"FETCH_LOG_TAG": tag}
    run(PY, "code/fetch_text.py", "--input", str(inp), "--arxiv", "include", env=env)
    run(PY, "code/extract_mentions.py", "--input", str(inp), "--tag", tag, "--logs", f"fetch_log_{tag}.jsonl")
    out = config.DATA / "shared" / tag
    out.mkdir(parents=True, exist_ok=True)
    for src, dst in ((f"fetch_log_{tag}.jsonl", "fetch_log.jsonl"), (f"mentions_{tag}.parquet", "mentions.parquet"),
                     (f"rules_{tag}.parquet", "rules.parquet")):
        if (config.DATA / "interim" / src).exists():
            shutil.move(config.DATA / "interim" / src, out / dst)
    pd.concat([cand, new[[c for c in cand.columns if c in new.columns]]], ignore_index=True).to_parquet(CANDIDATES, index=False)

    # 4. AI reading of the new passages
    run(PY, "code/build_tables.py")
    if not a.no_read:
        bdir = config.DATA / "reading" / "batches" / "all"
        old = {f.name for f in bdir.glob("batch_*.jsonl")}
        run(PY, "code/reading_batches.py", "make", "--stem", "all")
        todo = sorted(int(f.stem.split("_")[1]) for f in bdir.glob("batch_*.jsonl") if f.name not in old)
        if todo:
            nums = "\n".join(map(str, todo)) + "\n"
            subprocess.run(["xargs", "-P", str(a.readers), "-I{}", "bash", "scripts/read_batch_headless.sh", "{}", "haiku"],
                           input=nums, text=True, cwd=config.ROOT, check=False)
            run(PY, "code/reading_batches.py", "load", "--stem", "all")
            run(PY, "code/build_tables.py")

    # 5. website data, numbers, quality
    run(PY, "code/export_dashboard.py", env={"RELEASE_NOTE": f"Weekly refresh {today}: {len(new):,} new works from OpenAlex."})
    run(PY, "code/insights.py")
    run(PY, "code/opportunities.py")
    run(PY, "code/quality_report.py")

    # 6. alerts
    added = sorted(confirmed_ids() - before)
    state["new_confirmed"] = len(added)
    state["new_confirmed_ids"] = added
    save_state(state)
    print(f"{len(added):,} new confirmed papers", flush=True)
    if added and not a.no_alerts:
        run(PY, "code/alerts.py", "--ids", *added)


if __name__ == "__main__":
    main()
