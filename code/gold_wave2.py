"""Gold set wave 2: add the 210 papers to gold_set/gold_labels.csv (kit format) with the same rules as wave 1.

Labels come from gold_set/labels_human.csv (exported from the labelling page); disagreements on "counted or
not" are settled in gold_set/adjudication_wave2.csv (blind third reading). Rules (gold_set/agreement.md):
same label -> that label; same "counted or not", different categories -> union; different "counted or not"
-> adjudication. Scores: code/quality_report.py ("Whole pipeline").

    python code/gold_wave2.py
"""

import pandas as pd

import config

GOLD = config.ROOT / "gold_set"
ORDER = "UDCM"


def norm(s) -> list[str]:
    return sorted({x for x in str(s or "").replace(" ", "").split(",") if x}, key=ORDER.index)


def counted(c: list[str]) -> bool:
    return any(x in "UDC" for x in c)


def main() -> None:
    a = pd.read_csv(GOLD / "assignment.csv")
    a = a[a.wave.astype(str).isin(["2", "2.0"])]
    lab = pd.read_csv(GOLD / "labels_human.csv").fillna("")
    L = {(r.openalex_id, r.annotator): r for r in lab.itertuples()}
    adj = pd.read_csv(GOLD / "adjudication_wave2.csv").fillna("").set_index("openalex_id")
    inv = pd.read_parquet(config.DATA / "papers.parquet", columns=["openalex_id", "Field of knowledge (OpenAlex)", "AWS services", "is_confirmed"]).set_index("openalex_id")
    gold = pd.read_csv(GOLD / "gold_labels.csv")
    gold = gold[~gold.paper_id.isin(a.openalex_id)]
    rows = []
    for x in a.itertuples():
        r1, r2 = L[(x.openalex_id, x.annotator_1)], L[(x.openalex_id, x.annotator_2)]
        c1, c2 = norm(r1.categories), norm(r2.categories)
        if c1 == c2:
            final, conf, note = c1, "High" if r1.confidence == r2.confidence == "High" else "Medium", ""
            reason = r1.mention_reason if final == ["M"] else ""
        elif counted(c1) == counted(c2):
            final = sorted((set(c1) | set(c2)) - ({"M"} if counted(c1) else set()), key=ORDER.index)
            conf, note = "Medium", "categories differed; final = union of both labels (rule in agreement.md)"
            reason = r1.mention_reason or r2.mention_reason if final == ["M"] else ""
        else:
            j = adj.loc[x.openalex_id]
            final, conf = norm(j.adjudicated_categories), "Medium"
            reason = j.mention_reason if final == ["M"] else ""
            note = f"settled by a blind third reading: {j.rationale}"
        p = inv.loc[x.openalex_id] if x.openalex_id in inv.index else None
        rows.append({"paper_id": x.openalex_id, "year": int(x.year),
                     "field": p["Field of knowledge (OpenAlex)"] if p is not None else "",
                     "label_a": ",".join(c1), "label_b": ",".join(c2), "label_final": ",".join(final),
                     "confidence": conf, "reason_if_M": reason,
                     "services": p["AWS services"] if p is not None and counted(final) and p["is_confirmed"] else "",
                     "notes": note})
    out = pd.concat([gold, pd.DataFrame(rows)], ignore_index=True)
    out.to_csv(GOLD / "gold_labels.csv", index=False)
    print(f"gold_labels.csv: {len(out)} papers ({len(rows)} from wave 2)")


if __name__ == "__main__":
    main()
