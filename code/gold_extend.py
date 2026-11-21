"""Gold set, wave 2: measure the WHOLE pipeline, not only the AI-reading step.

Wave 1 (323 papers) was drawn among papers with an AWS passage in their body, so it measures the AI reading.
Wave 2 draws among every candidate whose open full text we read, stratified by what the pipeline decided
(confirmed / mention only / AWS only in the references / no AWS term found), so that papers the pipeline
discarded are checked by humans too. Each stratum has a weight (stratum size / papers drawn) used to estimate
end-to-end precision and recall in code/quality_report.py.

Usage:
    python code/gold_extend.py            # appends to gold_set/assignment.csv and gold_set/cards.jsonl
"""

import json

import pandas as pd

import config

GOLD = config.ROOT / "gold_set"
SEED = 20261121
PEOPLE = ["Susanna", "Lena", "Leo-Paul", "Victor", "Cristian", "Esteban"]
STRATA = {  # pipeline outcome -> papers to draw
    "confirmed": 60,
    "mention_only": 60,
    "references_only": 45,
    "no_aws_term": 45,
}


def stratum(cls: str) -> str:
    if cls == "Mention only (not counted)":
        return "mention_only"
    if cls == "Only in the reference list":
        return "references_only"
    if cls == "Not analysed: AWS term not found in the open text":
        return "no_aws_term"
    if cls.startswith(("Used AWS", "AWS open data", "AWS credits")):
        return "confirmed"
    return ""


def main() -> None:
    p = pd.read_parquet(config.DATA / "papers.parquet")
    p = p[p.full_text_status.isin(["ok", "text_without_aws"])].copy()
    p["stratum"] = p.Classification.map(stratum)
    old = pd.read_csv(GOLD / "assignment.csv")
    if "wave" in old.columns and (old.wave == 2).any():
        raise SystemExit("wave 2 already drawn")
    p = p[~p.openalex_id.isin(old.openalex_id)]
    m = pd.read_parquet(config.DATA / "mentions.parquet", columns=["openalex_id", "mention_id", "section", "sentence"])
    rows, cards = [], []
    for st, n in STRATA.items():
        pool = p[p.stratum == st]
        # spread over years: sample within year, proportional to the pool
        parts = [g.sample(max(1, round(n * len(g) / len(pool))), random_state=SEED) for _, g in pool.groupby("year")]
        draw = pd.concat(parts)
        draw = draw.sample(min(n, len(draw)), random_state=SEED)
        for r in draw.itertuples():
            rows.append({"openalex_id": r.openalex_id, "year": int(r.year), "stratum": st,
                         "weight": round(len(pool) / len(draw), 3), "link": r.PDF})
    rows = pd.DataFrame(rows).sample(frac=1, random_state=SEED).reset_index(drop=True)
    # rotating pairs, balanced: every person gets the same number of labels and labels with everyone
    pairs = [(a, b) for i, a in enumerate(PEOPLE) for b in PEOPLE[i + 1:]]
    rows["annotator_1"] = [pairs[i % len(pairs)][0] for i in range(len(rows))]
    rows["annotator_2"] = [pairs[i % len(pairs)][1] for i in range(len(rows))]
    for r in rows.itertuples():
        w = m[m.openalex_id == r.openalex_id]
        t = p.loc[p.openalex_id == r.openalex_id, "Title"].iloc[0]
        cards.append({"openalex_id": r.openalex_id, "title": t, "year": r.year, "link": r.link,
                      "windows": [{"mention_id": x.mention_id, "section": x.section, "text": x.sentence} for x in w.itertuples()]})
    old["wave"] = 1
    old["stratum"] = "ai_read"
    old["weight"] = ""
    new = rows.assign(wave=2, family="", rules_positive="", doi="")[list(old.columns)]
    pd.concat([old, new]).to_csv(GOLD / "assignment.csv", index=False)
    with (GOLD / "cards.jsonl").open("a", encoding="utf-8") as f:
        for c in cards:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")
    print(rows.stratum.value_counts().to_dict())
    print(pd.concat([rows.annotator_1, rows.annotator_2]).value_counts().to_dict())


if __name__ == "__main__":
    main()
