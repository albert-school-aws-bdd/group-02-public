"""Mechanical Turk pass (AWS ruling of 15 Nov 2026): what the slices downloaded so far add to release v0.3.

Release v0.3 (17,201 confirmed papers) is rebuilt with `G02_MTURK=0 python code/build_tables.py`;
the full inventory with the Mechanical Turk pass with `python code/build_tables.py`. This script reads
the slice logs and the AI readings made since config.MTURK_PASS_DATE and writes docs/mturk_addendum.md.

    python code/mturk_addendum.py
"""

import json

import pandas as pd

import config

OUT = config.ROOT / "docs" / "mturk_addendum.md"


def main() -> None:
    cand = pd.read_parquet(config.DATA / "candidates" / "candidates_mturk.parquet", columns=["openalex_id", "year"])
    slices = []
    for d in sorted((config.DATA / "shared").glob("mturk_*")):
        log = pd.read_json(d / "fetch_log.jsonl", lines=True).drop_duplicates("openalex_id", keep="last")
        slices.append({"slice": d.name.replace("mturk_", ""), "works": len(log),
                       "texts": int(log.status.isin(["ok", "text_without_aws"]).sum()),
                       "pending": int((log.status == "pending_arxiv").sum())})
    r = pd.read_parquet(config.DATA / "reading" / "readings_all.parquet")
    r = r[r.date_read.astype(str).str[:10] >= config.MTURK_PASS_DATE].drop_duplicates("openalex_id", keep="last")
    conf = r[r.categories.fillna("").str.contains("U|D|C")]
    mt_only = conf[conf.openalex_id.isin(cand.openalex_id)]
    yr = mt_only.merge(cand, on="openalex_id").year.value_counts().sort_index()
    w = []
    w.append("# Mechanical Turk pass: addendum to release v0.3\n")
    w.append("AWS ruled on 15 Nov 2026 that Amazon Mechanical Turk counts as AWS use. OpenAlex lists "
             f"{len(cand):,} works 2016-2026 that mention Mechanical Turk and were not already among our candidates. "
             "They were split into six slices, downloaded on the team's computers with the same rules (legal open texts "
             "only, robots.txt, no text stored), and their Mechanical Turk passages read by AI with the same method "
             "(g02-0.5, verbatim check).\n")
    w.append(f"Slices downloaded so far: {len(slices)} of 6.\n")
    w.append("| Slice | Works processed | Open texts read |")
    w.append("|---|---|---|")
    for s in slices:
        w.append(f"| {s['slice']} | {s['works']:,} | {s['texts']:,} |")
    w.append("")
    w.append(f"Papers read by AI in this pass: {len(r):,}; confirmed: **{len(conf):,}**, of which {len(mt_only):,} come from the "
             f"Mechanical Turk works and {len(conf) - len(mt_only):,} are earlier candidates whose only passage was about Mechanical Turk.\n")
    w.append("Confirmed papers from the Mechanical Turk works, by year: " + ", ".join(f"{int(y)}: {n:,}" for y, n in yr.items()) + ".\n")
    w.append("These papers are in the repository's full build (`python code/build_tables.py`) but not in release v0.3, "
             "the figures of the website, the notes and the quality report; they will join the next release once every "
             "slice is read. They are a lower bound for the same reasons as the rest of the inventory.\n")
    OUT.write_text("\n".join(w), encoding="utf-8")
    print(json.dumps({"slices": len(slices), "read": len(r), "confirmed": len(conf), "from_mturk_works": len(mt_only)}))


if __name__ == "__main__":
    main()
