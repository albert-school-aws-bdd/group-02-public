"""Step 4: AI reading — prepare batches and load / check results.

The reading itself follows skills/aws-paper-reader/SKILL.md (Claude, Kiro or an API).
Saved results in data/reading/results/ make the whole inventory replayable exactly.

Usage:
    python code/reading_batches.py make --stem candidates_sample   # write data/reading/batches/*.jsonl
    python code/reading_batches.py load --stem candidates_sample    # check results, write readings parquet
"""

import argparse
import datetime as dt
import hashlib
import json
import re
import sys


import config

READ = config.DATA / "reading"
BATCH_SIZE = 40
MAX_WINDOWS = 8  # per paper, best evidence first
SKILL = config.ROOT / "skills" / "aws-paper-reader" / "SKILL.md"
STRONG = re.compile(r"(?i:[a-z]{1,4}\d[a-z]{0,4}\.\d{0,3}x?large)|s3://|credit|Open Data|grant|"
                    r"supported by|thank|SageMaker|Bedrock|Braket|EC2", re.I)
SECTION_RANK = {"acknowledgements": 0, "body": 1, "after_references": 1, "references_uncertain": 2,
                "references": 3}


def manifest(kind: str) -> dict:
    return {"kind": kind, "method_version": config.METHOD_VERSION,
            "skill_sha256": hashlib.sha256(SKILL.read_bytes()).hexdigest(),
            "created": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")}


def make(stem: str) -> None:
    import pandas as pd
    if stem == "all":  # the merged team tables built by code/build_tables.py (long passages already cut)
        m = pd.read_parquet(config.DATA / "mentions.parquet").rename(columns={"sentence": "window"})
        m["is_mturk"] = m.kind.eq("Mechanical Turk")
        c = pd.read_parquet(config.DATA / "candidates" / "candidates_2016_2026.parquet")
        papers = pd.read_parquet(config.DATA / "papers.parquet", columns=["openalex_id", "Method"])
        done = set(papers.loc[papers.Method == "Read by AI", "openalex_id"])
        # Read each paper once: its main row (merged versions are skipped unless the main row has no text).
        with_text = set(m.openalex_id)
        m = m[(m.openalex_id == m.paper_id) | ~m.paper_id.isin(with_text)]
        m = m[~m.paper_id.isin(done) & ~m.openalex_id.isin(done)]
    else:
        m = pd.read_parquet(config.DATA / "interim" / f"mentions_{stem}.parquet")
        c = pd.read_parquet(config.DATA / "interim" / f"{stem}.parquet")
    aws = m[~m.is_mturk]
    # MTurk windows only for papers that also mention AWS, and never twice the same passage.
    mt = m[m.is_mturk & m.openalex_id.isin(aws.openalex_id)]
    near = mt.merge(aws[["openalex_id", "char_pos"]], on="openalex_id", suffixes=("", "_a"))
    dup = near.loc[(near.char_pos - near.char_pos_a).abs() < 700, "mention_id"]
    m = pd.concat([aws, mt[~mt.mention_id.isin(dup)]])
    # Best evidence first: acknowledgements, strong terms, body; false friends and references last.
    m = m.assign(
        o1=m.section.map(SECTION_RANK).fillna(1) + 2 * m.false_friend_hint.astype(int),
        o2=~m.window.str.contains(STRONG),
    ).sort_values(["openalex_id", "o1", "o2", "char_pos"])

    cards = []
    meta = c.set_index("openalex_id")
    for oid, g in m.groupby("openalex_id", sort=True):
        body = g[g.section != "references"]
        if body.empty:  # only in the reference list: not read by AI (label "only in references")
            continue
        g = pd.concat([body, g[g.section == "references"].head(1)]).head(MAX_WINDOWS)
        cards.append({
            "openalex_id": oid,
            "title": meta.at[oid, "title"],
            "year": int(meta.at[oid, "year"]),
            "windows": [{"mention_id": r.mention_id, "section": r.section, "text": r.window}
                        for r in g.itertuples()],
        })
        cards[-1]["windows_hash"] = hashlib.sha1("|".join(w["mention_id"] + w["text"] for w in cards[-1]["windows"])
                                                 .encode()).hexdigest()[:12]

    out = READ / "batches" / stem
    out.mkdir(parents=True, exist_ok=True)
    # Incremental: papers already in a batch are never batched again (new texts arrive day by day).
    old = sorted(out.glob("batch_*.jsonl"))
    # A paper is batched again only if its passages changed (e.g. a better text arrived later).
    seen = {(d["openalex_id"], d.get("windows_hash")) for f in old for x in f.open(encoding="utf-8") if x.strip()
            for d in [json.loads(x)]}
    cards = [cd for cd in cards if (cd["openalex_id"], cd["windows_hash"]) not in seen]
    start = int(old[-1].stem.split("_")[1]) + 1 if old else 0
    for i in range(0, len(cards), BATCH_SIZE):
        with (out / f"batch_{start + i // BATCH_SIZE:04d}.jsonl").open("w", encoding="utf-8") as f:
            for card in cards[i:i + BATCH_SIZE]:
                f.write(json.dumps(card, ensure_ascii=False) + "\n")
    (out / "manifest.json").write_text(json.dumps(manifest("batches"), indent=1))
    n = (len(cards) + BATCH_SIZE - 1) // BATCH_SIZE
    print(f"{len(cards)} new papers -> {n} new batches (batch_{start:04d}..) in {out}")


def load(stem: str) -> None:
    import pandas as pd
    bdir, rdir = READ / "batches" / stem, READ / "results" / stem
    rows, problems = [], []
    # Who / what produced the readings: written by the reader next to its results.
    mf = rdir / "manifest.json"
    meta = json.loads(mf.read_text()) if mf.exists() else {}
    if not meta:
        problems.append("results/manifest.json missing (method_version, model, date_read)")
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
            mid = r.get("evidence_mention_id")
            if mid and mid not in {w["mention_id"] for w in card["windows"]}:
                problems.append(f"{card['openalex_id']}: evidence_mention_id not one of its windows")
            per = meta.get("batches", {}).get(bf.name, {})  # per-batch model / date when they differ
            mf_b = rf.with_suffix(".meta.json")              # written by the reader itself (Kiro, Claude...)
            if mf_b.exists():
                per = {**per, **json.loads(mf_b.read_text(encoding="utf-8"))}
            rows.append({**r, "reading_batch": bf.name, "reader": per.get("reader"),
                         "method_version": per.get("method_version", meta.get("method_version")),
                         "reader_model": per.get("model", meta.get("model")),
                         "date_read": per.get("date_read", meta.get("date_read"))})
    df = pd.DataFrame(rows)
    out = READ / f"readings_{stem}.parquet"
    if not df.empty:
        df.to_parquet(out, index=False)
    print(f"{len(df)} readings loaded -> {out}")
    for p in problems:
        print("PROBLEM:", p)
    sys.exit(1 if problems else 0)


def check(stem: str, batch: str) -> None:
    """Check ONE result file against its batch (run it after reading a batch, before committing)."""
    name = f"batch_{int(batch):04d}.jsonl" if batch.isdigit() else batch
    cards = [json.loads(x) for x in (READ / "batches" / stem / name).open(encoding="utf-8") if x.strip()]
    rf = READ / "results" / stem / name
    errors = []
    if not rf.exists():
        sys.exit(f"{rf} does not exist yet")
    try:
        res = [json.loads(x) for x in rf.open(encoding="utf-8") if x.strip()]
    except json.JSONDecodeError as e:
        sys.exit(f"Not valid JSON: {e}")
    if [r.get("openalex_id") for r in res] != [c["openalex_id"] for c in cards]:
        errors.append(f"{len(res)} results for {len(cards)} papers, or not in the same order")
    need = {"openalex_id", "categories", "confidence", "reason_if_m", "evidence_mention_id", "evidence_sentence", "edge_rule"}
    for c, r in zip(cards, res):
        miss = need - set(r)
        if miss:
            errors.append(f"{c['openalex_id']}: missing {sorted(miss)}")
        if not set(str(r.get("categories", "")).split(",")) <= set("UDCM") or not r.get("categories"):
            errors.append(f"{c['openalex_id']}: categories must be U, D, C (comma-separated) or M")
        texts = " ".join(" ".join(w["text"].split()) for w in c["windows"])
        if " ".join(str(r.get("evidence_sentence") or "").split()) not in texts:
            errors.append(f"{c['openalex_id']}: evidence_sentence is not verbatim from its passages")
        if r.get("evidence_mention_id") not in {w["mention_id"] for w in c["windows"]}:
            errors.append(f"{c['openalex_id']}: evidence_mention_id is not one of its passages")
    kiro = config.ROOT / ".kiro" / "skills" / "aws-paper-reader" / "SKILL.md"
    if kiro.exists() and kiro.read_bytes() != SKILL.read_bytes():
        errors.append(".kiro/skills/aws-paper-reader/SKILL.md differs from skills/aws-paper-reader/SKILL.md")
    if not rf.with_suffix(".meta.json").exists():
        errors.append(f"{rf.with_suffix('.meta.json').name} missing (model, date_read, reader)")
    for e in errors:
        print("PROBLEM:", e)
    print(f"{name}: {len(res)} papers, {'OK' if not errors else str(len(errors)) + ' problem(s)'}")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("action", choices=["make", "load", "check"])
    ap.add_argument("--stem", required=True)
    ap.add_argument("--batch", help="check: batch number (e.g. 137) or file name")
    ap.add_argument("--batch-size", type=int, default=BATCH_SIZE, help="make: papers per batch")
    a = ap.parse_args()
    if a.action == "make":
        BATCH_SIZE = a.batch_size
        make(a.stem)
    elif a.action == "load":
        load(a.stem)
    else:
        check(a.stem, a.batch)
