"""Human gold set: draw the papers, assign them to annotator pairs, and score the AI reader.

Design (docs/04 + review rounds):
  - two humans label every gold paper independently and BLIND (they never see the AI or rule labels);
  - the draw is stratified by query family, year and rules pre-class, and deliberately includes
    rule-negatives (rules said M) so that recall, not only precision, is measured;
  - disagreements are settled together and the agreed rule is written in gold_set/agreement.md.

Usage:
    python code/gold_set.py draw --stem candidates_sample --n 323 --annotators A B C D E F
    python code/gold_set.py score --stem candidates_sample      # once gold_set/gold_labels.csv exists

Outputs (versioned): gold_set/assignment.csv (paper -> 2 annotators), gold_set/cards.jsonl
(the passages each annotator reads, no labels), later gold_set/gold_labels.csv and quality/gold_scores.md.
"""

import argparse
import datetime as dt
import itertools
import json

import pandas as pd

import config

GOLD = config.ROOT / "gold_set"


def draw(stem: str, n: int, annotators: list[str], seed: int = 7) -> None:
    cards = [json.loads(x) for f in sorted((config.DATA / "reading" / "batches" / stem).glob("batch_*.jsonl"))
             for x in f.open(encoding="utf-8")]
    cards = pd.DataFrame(cards)
    cand = pd.read_parquet(config.DATA / "interim" / f"{stem}.parquet")[["openalex_id", "found_with", "doi"]]
    rules = pd.read_parquet(config.DATA / "interim" / f"rules_{stem}.parquet")[["openalex_id", "rules_class"]]
    df = cards.merge(cand, on="openalex_id").merge(rules, on="openalex_id", how="left")
    df["family"] = df.found_with.str.split("; ").str[0]
    df["rules_positive"] = df.rules_class.fillna("M").str.contains("U|D|C")
    # Stratified draw: family x rules sign, proportional, every stratum represented.
    strata = df.groupby(["family", "rules_positive"])
    take = max(1, n // max(1, strata.ngroups))
    # Explicit loop: groupby().apply drops the grouping columns in pandas >= 3.
    picked = pd.concat([g.sample(min(len(g), take), random_state=seed) for _, g in strata], ignore_index=True)
    rest = df[~df.openalex_id.isin(picked.openalex_id)]
    if len(picked) < n and len(rest):
        picked = pd.concat([picked, rest.sample(min(len(rest), n - len(picked)), random_state=seed)])
    picked = picked.sample(frac=1, random_state=seed).reset_index(drop=True)  # shuffle order

    pairs = list(itertools.combinations(annotators, 2))  # rotating pairs spread the workload
    picked["annotator_1"], picked["annotator_2"] = zip(*[pairs[i % len(pairs)] for i in range(len(picked))])
    GOLD.mkdir(exist_ok=True)
    cols = ["openalex_id", "year", "family", "rules_positive", "doi", "annotator_1", "annotator_2"]
    picked[cols].to_csv(GOLD / "assignment.csv", index=False)
    with (GOLD / "cards.jsonl").open("w", encoding="utf-8") as f:
        for r in picked.itertuples():
            f.write(json.dumps({"openalex_id": r.openalex_id, "title": r.title, "year": r.year,
                                "link": r.doi if isinstance(r.doi, str) and r.doi else f"https://openalex.org/{r.openalex_id}",
                                "windows": r.windows}, ensure_ascii=False) + "\n")
    load = pd.concat([picked.annotator_1, picked.annotator_2]).value_counts().sort_index()
    print(f"{len(picked)} gold papers drawn; labels per annotator:\n{load.to_string()}")
    print(picked.groupby(["family", "rules_positive"]).size().to_string())


def score(stem: str) -> None:
    gold = pd.read_csv(GOLD / "gold_labels.csv")  # paper_id,label_a,label_b,label_final,...
    ai = pd.read_parquet(config.DATA / "reading" / f"readings_{stem}.parquet")
    df = gold.merge(ai[["openalex_id", "categories", "edge_rule"]] if "edge_rule" in ai else ai[["openalex_id", "categories"]],
                    left_on="paper_id", right_on="openalex_id")
    lines = ["# Gold-set scores", ""]
    agree = (df.label_a == df.label_b).mean()
    lines.append(f"Annotator agreement before discussion: {agree:.1%} on {len(df)} papers.")
    js = {"n": int(len(df)), "agreement": round(float(agree), 4), "date": dt.date.today().isoformat(), "categories": {}}
    for cat in "UDC":
        truth = df.label_final.str.contains(cat)
        pred = df.categories.str.contains(cat)
        tp, fp, fn = (truth & pred).sum(), (~truth & pred).sum(), (truth & ~pred).sum()
        prec = tp / (tp + fp) if tp + fp else float("nan")
        rec = tp / (tp + fn) if tp + fn else float("nan")
        lines.append(f"- {cat}: precision {prec:.2f}, recall {rec:.2f} (tp {tp}, fp {fp}, fn {fn})")
        js["categories"][cat] = {"tp": int(tp), "fp": int(fp), "fn": int(fn)}
    (config.ROOT / "quality").mkdir(exist_ok=True)
    # read by code/export_dashboard.py (precision and recall with 95 % intervals on the website)
    (config.ROOT / "quality" / "gold_scores.json").write_text(json.dumps(js, indent=1), encoding="utf-8")
    (config.ROOT / "quality" / "gold_scores.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("action", choices=["draw", "score"])
    p.add_argument("--stem", required=True)
    p.add_argument("--n", type=int, default=500)
    p.add_argument("--annotators", nargs="*", default=list("ABCDEF"))
    a = p.parse_args()
    draw(a.stem, a.n, a.annotators) if a.action == "draw" else score(a.stem)
