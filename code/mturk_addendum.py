"""Mechanical Turk pass (AWS ruling of 15 Nov 2026): what it adds, for release v0.4.

Reads the slice logs, the inventory (data/papers.parquet) and the website export (papers.json), and writes
docs/mturk_addendum.md. Release v0.3 (before the pass) is rebuilt with `G02_MTURK=0 python code/build_tables.py`.

    python code/mturk_addendum.py
"""

import json

import pandas as pd

import config

OUT = config.ROOT / "docs" / "mturk_addendum.md"


def main() -> None:
    harvested = pd.read_parquet(config.DATA / "candidates" / "candidates_mturk.parquet", columns=["openalex_id", "year"])
    inv = pd.read_parquet(config.DATA / "papers.parquet", columns=["openalex_id", "year", "full_text_status", "is_confirmed"])
    new = inv[inv.openalex_id.isin(harvested.openalex_id)]
    P = pd.DataFrame(json.loads((config.ROOT / "dashboard" / "public" / "data" / "papers.json").read_text(encoding="utf-8")))
    only = P[P.svc.map(lambda s: list(s) == ["Amazon Mechanical Turk"])]
    slices = []
    for d in sorted((config.DATA / "shared").glob("mturk_*")):
        log = pd.read_json(d / "fetch_log.jsonl", lines=True).drop_duplicates("openalex_id", keep="last")
        slices.append({"slice": d.name.replace("mturk_", ""), "works": len(log),
                       "texts": int(log.status.isin(["ok", "text_without_aws"]).sum()),
                       "pending": int((log.status == "pending_arxiv").sum())})
    pending = int((new.full_text_status == "pending_arxiv").sum())
    w = ["# Mechanical Turk pass (release v0.4)\n",
         "AWS ruled on 15 Nov 2026 that Amazon Mechanical Turk counts as AWS use. On 21 Nov we harvested from OpenAlex every work of "
         "2016-2026 that mentions Mechanical Turk: 59,040 works, of which "
         f"{len(harvested):,} were not already among our AWS candidates. After merging preprints with their published versions, "
         f"{len(new):,} new candidates joined the inventory. They were split into six slices, downloaded on the team's computers with the "
         "same rules (legal open texts only, robots.txt, no text stored), and their Mechanical Turk passages were read by AI with the same "
         "method (g02-0.5, verbatim check).\n",
         "| Slice | Works processed | Open texts read | Left in the arXiv queue |", "|---|---|---|---|"]
    for s in slices:
        w.append(f"| {s['slice']} | {s['works']:,} | {s['texts']:,} | {s['pending']:,} |")
    w.append("")
    w.append(f"{pending:,} works were left unread: arXiv allows one request every 15 seconds per computer, and the arXiv queue of slice 1 "
             "was stopped on 26 Nov to keep the release on time (one more work in slice 5 was skipped after its download hung). They "
             "count as not read, never guessed, and the weekly refresh can read them later.\n")
    yr = only.groupby("y").size()
    w.append(f"**Result.** {len(only):,} confirmed papers have Amazon Mechanical Turk as their only AWS service ({int(only.cat.map(lambda c: 'C' in c).sum()):,} of them "
             "also thank AWS credits). By year: " + ", ".join(f"{int(y)}: {n:,}" for y, n in yr.items()) + ". Mechanical Turk papers "
             "peaked in 2021 and have fallen since; 2026 is partial.\n")
    w.append("**Accuracy.** The human gold set predates this pass. An independent AI reader re-read 100 of these papers at random, "
             "blind: see `quality/mturk_spotcheck.csv` and the quality report. A human check is the next step.\n")
    OUT.write_text("\n".join(w), encoding="utf-8")
    print(json.dumps({"new_candidates": len(new), "pending": pending, "mturk_only_confirmed": len(only)}))


if __name__ == "__main__":
    main()
