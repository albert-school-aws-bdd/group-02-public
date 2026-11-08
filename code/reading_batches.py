"""Step 4: AI reading — prepare batches and load / check results.

The reading itself follows skills/aws-paper-reader/SKILL.md (Claude, Kiro or an API).
Saved results in data/reading/results/ make the whole inventory replayable exactly.

Usage:
    python code/reading_batches.py make --stem candidates_sample   # write data/reading/batches/*.jsonl
    python code/reading_batches.py load --stem candidates_sample    # check results, write readings parquet
"""

import argparse
import json
import sys

import pandas as pd

import config

READ = config.DATA / "reading"
BATCH_SIZE = 40
MAX_WINDOWS = 8  # per paper, body and acknowledgements first (as in the pilot)


def make(stem: str) -> None:
    m = pd.read_parquet(config.DATA / "interim" / f"mentions_{stem}.parquet")
    c = pd.read_parquet(config.DATA / "interim" / f"{stem}.parquet")
    m = m[~m.is_mturk | m.openalex_id.isin(m.loc[~m.is_mturk, "openalex_id"])]
    order = {"body": 0, "acknowledgements": 1, "references": 2}
    m = m.assign(o=m.section.map(order)).sort_values(["openalex_id", "o", "char_pos"])

    cards = []
    meta = c.set_index("openalex_id")
    for oid, g in m.groupby("openalex_id", sort=True):
        body = g[g.section != "references"]
        if body.empty:  # only in references: no AI reading needed (label N by rule)
            continue
        g = pd.concat([body, g[g.section == "references"].head(1)]).head(MAX_WINDOWS)
        cards.append({
            "openalex_id": oid,
            "title": meta.at[oid, "title"],
            "year": int(meta.at[oid, "year"]),
            "windows": [{"mention_id": r.mention_id, "section": r.section, "text": r.window}
                        for r in g.itertuples()],
        })

    out = READ / "batches" / stem
    out.mkdir(parents=True, exist_ok=True)
    for i in range(0, len(cards), BATCH_SIZE):
        with (out / f"batch_{i // BATCH_SIZE:04d}.jsonl").open("w", encoding="utf-8") as f:
            for card in cards[i:i + BATCH_SIZE]:
                f.write(json.dumps(card, ensure_ascii=False) + "\n")
    print(f"{len(cards)} papers -> {(len(cards) - 1) // BATCH_SIZE + 1} batches in {out}")


def load(stem: str) -> None:
    bdir, rdir = READ / "batches" / stem, READ / "results" / stem
    rows, problems = [], []
    for bf in sorted(bdir.glob("batch_*.jsonl")):
        cards = [json.loads(line) for line in bf.open(encoding="utf-8")]
        rf = rdir / bf.name
        if not rf.exists():
            problems.append(f"{bf.name}: no result yet")
            continue
        res = [json.loads(line) for line in rf.open(encoding="utf-8") if line.strip()]
        if [r["openalex_id"] for r in res] != [c["openalex_id"] for c in cards]:
            problems.append(f"{bf.name}: ids/order differ from the batch")
            continue
        for card, r in zip(cards, res):
            texts = " ".join(" ".join(w["text"].split()) for w in card["windows"])
            ev = " ".join((r.get("evidence_sentence") or "").split())
            if ev and ev not in texts:
                problems.append(f"{card['openalex_id']}: evidence sentence not verbatim")
            rows.append({**r, "reading_batch": bf.name, "method_version": config.METHOD_VERSION})
    df = pd.DataFrame(rows)
    out = READ / f"readings_{stem}.parquet"
    if not df.empty:
        df.to_parquet(out, index=False)
    print(f"{len(df)} readings loaded -> {out}")
    for p in problems:
        print("PROBLEM:", p)
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("action", choices=["make", "load"])
    ap.add_argument("--stem", required=True)
    a = ap.parse_args()
    make(a.stem) if a.action == "make" else load(a.stem)
