"""Opportunities for AWS: where research use of AWS is low, growing, or close to converting.

Reads the inventory (data/papers.parquet, dashboard/public/data/papers.json) and OpenAlex totals (works
published per field and per country, same document types as our harvest), and writes
dashboard/public/data/opportunities.json for the website's Opportunities page and its MCP tool.

    python code/opportunities.py

Every figure is a count of papers, or a ratio of two counts; each section says what is counted.
OpenAlex totals are cached in data/sizing/openalex_totals.json (delete it to refresh them).
"""

import collections
import datetime as dt
import json
import re
import statistics

import pandas as pd

import config
from harvest_openalex import TYPES, get

OUT = config.ROOT / "dashboard" / "public" / "data" / "opportunities.json"
CACHE = config.DATA / "sizing" / "openalex_totals.json"
EARLY, RECENT = (2016, 2019), (2022, 2025)  # 2026 is partial: left out of growth comparisons
READ = {"ok", "text_without_aws"}

# Year AWS announced the service (preview or launch); only services announced in 2016 or later,
# so that the delay before the first research paper can be measured inside our window.
LAUNCH = {
    "Amazon Athena": 2016, "Amazon Rekognition": 2016, "Amazon Polly": 2016, "Amazon Lex": 2016,
    "AWS Glue": 2016, "AWS Batch": 2016, "Amazon SageMaker": 2017, "Amazon Comprehend": 2017,
    "Amazon Transcribe": 2017, "Amazon Translate": 2017, "AWS Fargate": 2017, "Amazon EKS": 2017,
    "Amazon Neptune": 2017, "AWS IoT Greengrass": 2016, "Amazon SageMaker Ground Truth": 2018,
    "Amazon Textract": 2018, "Amazon Timestream": 2018, "Amazon Comprehend Medical": 2018,
    "AWS ParallelCluster": 2018, "Amazon Braket": 2019, "AWS Trainium": 2020,
    "Amazon Bedrock": 2023, "Amazon Nova": 2024,
}
MODELS = [("Anthropic Claude", r"\bClaude\b"), ("Meta Llama", r"\bLlama\b|\bLLaMA\b"), ("Mistral", r"\bMistral\b|\bMixtral\b"),
          ("Amazon Titan", r"\bTitan\b"), ("Amazon Nova", r"\bNova\b"), ("Cohere", r"\bCohere\b"),
          ("AI21 Jurassic / Jamba", r"Jurassic|Jamba|AI21"), ("Stable Diffusion", r"Stable Diffusion|Stability AI"),
          ("DeepSeek", r"DeepSeek")]


def r1(x: float) -> float:
    return round(float(x), 1)


def totals() -> dict:
    """OpenAlex works per field and per country, early and recent periods (cached)."""
    if CACHE.exists():
        return json.loads(CACHE.read_text(encoding="utf-8"))
    out = {"date": dt.date.today().isoformat(), "types": TYPES}
    for key, gb in (("field", "primary_topic.field.id"), ("country", "authorships.institutions.country_code")):
        for name, (a, b) in (("early", EARLY), ("recent", RECENT)):
            d = get({"filter": f"publication_year:{a}-{b},{TYPES}", "group_by": gb})
            out[f"{key}_{name}"] = {g["key_display_name"] if key == "field" else g["key"].rsplit("/", 1)[-1]: g["count"]
                                    for g in d["group_by"]}
    CACHE.write_text(json.dumps(out, indent=1), encoding="utf-8")
    return out


def in_period(y, period) -> bool:
    return period[0] <= y <= period[1]


def main() -> None:
    P = json.loads((config.ROOT / "dashboard" / "public" / "data" / "papers.json").read_text(encoding="utf-8"))
    d = pd.DataFrame(P)
    inv = pd.read_parquet(config.DATA / "papers.parquet")
    inv["fld"] = inv["Field of knowledge (OpenAlex)"].fillna("").str.split(" > ").str[1].fillna("")
    inv["read"] = inv.full_text_status.isin(READ)
    T = totals()
    years = sorted(d.y.unique())
    out: dict = {"generated": dt.date.today().isoformat(), "periods": {"early": EARLY, "recent": RECENT},
                 "openalex_totals_date": T["date"], "confirmed": len(d)}

    # ------------------------------------------------------------ 1. fields: penetration and headroom
    rows = []
    for f, g in inv.groupby("fld"):
        if not f:
            continue
        r = {"field": f}
        for name, per in (("early", EARLY), ("recent", RECENT)):
            gp = g[g.year.between(*per)]
            cov = gp.read.sum() / len(gp) if len(gp) else 0
            conf = int(gp.is_confirmed.sum())
            works = T[f"field_{name}"].get(f, 0)
            r[f"{name}_confirmed"] = conf
            r[f"{name}_works"] = works
            r[f"{name}_coverage"] = round(cov, 3)
            # confirmed per 10,000 published works, corrected for the share of candidate texts we could read
            r[f"{name}_rate"] = round(conf / cov / works * 1e4, 2) if works and cov else None
        rows.append(r)
    fields = [r for r in rows if r["recent_works"] >= 200_000 and r["recent_rate"] is not None]
    overall = sum(r["recent_confirmed"] / max(r["recent_coverage"], 1e-9) for r in fields) / sum(r["recent_works"] for r in fields) * 1e4
    for r in fields:
        r["growth"] = round(r["recent_rate"] / r["early_rate"], 2) if r["early_rate"] else None
        per_year = r["recent_works"] / 4
        r["headroom_per_year"] = int(max(0, (overall - r["recent_rate"]) * per_year / 1e4))
    fields.sort(key=lambda r: -r["recent_rate"])
    out["fields"] = {"overall_rate": round(overall, 2), "rows": fields}

    # ------------------------------------------------------------ 2. countries
    def ctys(row) -> set:
        return set(row["cty"]) | set(row["ctyL"])
    code = {}
    for _, r in inv[["first_author_country_code", "First author country"]].dropna().iterrows():
        for c, n in zip(str(r.iloc[0]).split(";"), str(r.iloc[1]).split("; ")):
            if c.strip() and n.strip():
                code.setdefault(n.strip(), c.strip())
    crow = []
    for name, cc in code.items():
        if not cc:
            continue
        rr = {"country": name, "code": cc}
        for pn, per in (("early", EARLY), ("recent", RECENT)):
            conf = int(sum(1 for p in P if in_period(p["y"], per) and name in ctys(p)))
            works = T[f"country_{pn}"].get(cc, 0)
            rr[f"{pn}_confirmed"] = conf
            rr[f"{pn}_works"] = works
            rr[f"{pn}_rate"] = round(conf / works * 1e4, 2) if works else None
        crow.append(rr)
    crow = [r for r in crow if r["recent_works"] >= 100_000 and r["recent_rate"] is not None]
    for r in crow:
        r["growth"] = round(r["recent_rate"] / r["early_rate"], 2) if r["early_rate"] else None
    crow.sort(key=lambda r: -r["recent_works"])
    out["countries"] = {"rows": crow[:45], "note": "papers with a first or last author in the country, per 10,000 works with at least one author there"}

    # ------------------------------------------------------------ 3. institutions
    def inst1(a: str) -> str:
        return (a or "").split("; ")[0].strip()
    d["aff"] = d.faAff.map(inst1)
    d["itype"] = d.inst.fillna("").str.split("; ").str[0]
    known = d[d.aff != ""]
    top = known.groupby("aff").agg(n=("id", "size"), country=("cty", lambda s: next((x[0] for x in s if x), "")),
                                   itype=("itype", "first")).sort_values("n", ascending=False)
    a = known[known.y.between(2021, 2022)].groupby("aff").size()
    b = known[known.y.between(2024, 2025)].groupby("aff").size()
    rising = pd.DataFrame({"before": a, "after": b}).fillna(0).astype(int)
    rising = rising[(rising.after >= 8) & ~rising.index.str.startswith("Amazon")]  # targets: Amazon itself left out
    rising["gain"] = rising.after - rising.before
    rising = rising.sort_values(["gain", "after"], ascending=False).head(20)
    first = known.groupby("aff").y.min()
    newcomers = first[first >= 2025]
    out["institutions"] = {
        "top": [{"name": k, "papers": int(v.n), "country": v.country, "type": v.itype} for k, v in top.head(25).iterrows()],
        "rising": [{"name": k, "before": int(v.before), "after": int(v.after), "gain": int(v.gain)} for k, v in rising.iterrows()],
        "n_institutions": int(known.aff.nunique()),
        "newcomers_2025_2026": int(len(newcomers)),
        "companies": [{"name": k, "papers": int(v)} for k, v in known[(known.itype == "Company") & ~known.aff.str.startswith("Amazon")].groupby("aff").size()
                      .sort_values(ascending=False).head(12).items()],
        "by_type": {k: int(v) for k, v in d.itype.replace("", "Unknown").value_counts().items()},
        "amazon_authored": int(known.aff.str.startswith("Amazon").sum()),
        "share_top25": r1(100 * top.head(25).n.sum() / len(d)),
    }

    # ------------------------------------------------------------ 4. credits: who gets them, what follows
    d["isC"] = d.cat.map(lambda c: "C" in c)
    d["isU"] = d.cat.map(lambda c: "U" in c)
    cred = d[d.isC]
    names_later: dict[str, list[int]] = collections.defaultdict(list)
    for p in P:
        if "U" in p["cat"]:
            for n in (p["fa"], p["la"]):
                if n and len(n.split()) >= 2:
                    names_later[n.lower()].append(p["y"])
    def later(p) -> list[int]:
        return [y for n in (p.fa, p.la) if isinstance(n, str) and len(n.split()) >= 2 for y in names_later.get(n.lower(), []) if y > p.y]

    def follow_rate(df):
        el = df[df.y <= 2024]  # later years: too recent to see a later paper
        hits = [later(p) for p in el.itertuples()]
        n = sum(1 for h in hits if h)
        return len(el), n, [min(h) - p.y for h, p in zip(hits, el.itertuples()) if h]
    eligible, follow, lags = follow_rate(cred)
    b_el, b_n, _ = follow_rate(d[d.isU & ~d.isC])   # baseline: AWS users without credits
    o_el, o_n, _ = follow_rate(cred[~cred.isU])     # credits papers that do not describe a use
    by_field = d.groupby("fld").agg(conf=("id", "size"), credits=("isC", "sum")).query("conf >= 150")
    by_field["credit_share"] = (100 * by_field.credits / by_field.conf).round(1)
    by_cty = collections.Counter(c for p in P if "C" in p["cat"] for c in p["cty"][:1])
    all_cty = collections.Counter(c for p in P for c in p["cty"][:1])
    out["credits"] = {
        "papers": int(len(cred)),
        "by_year": [{"y": int(y), "credits": int(g.isC.sum()), "confirmed": int(len(g))} for y, g in d.groupby("y")],
        "also_use_same_paper": r1(100 * (cred.isU.sum()) / len(cred)),
        "followed_by_use": {"eligible": eligible, "followed": follow, "share": r1(100 * follow / eligible) if eligible else None,
                            "median_lag_years": statistics.median(lags) if lags else None,
                            "baseline_share": r1(100 * b_n / b_el) if b_el else None,
                            "credits_only_share": r1(100 * o_n / o_el) if o_el else None},
        "credits_only": int((~cred.isU).sum()),
        "by_field": [{"field": f, "confirmed": int(v.conf), "credits": int(v.credits), "share": float(v.credit_share)}
                     for f, v in by_field.sort_values("credit_share", ascending=False).iterrows()],
        "by_country": [{"country": c, "credits": n, "confirmed": all_cty[c], "share": r1(100 * n / all_cty[c])}
                       for c, n in by_cty.most_common(12)],
    }
    ara = inv[inv.amazon_research_award == "yes"]
    out["research_award"] = {"papers": int(len(ara)), "with_aws_use": int(ara.is_confirmed.sum()),
                             "share": r1(100 * ara.is_confirmed.mean()) if len(ara) else None,
                             "by_year": [{"y": int(y), "papers": int(len(g)), "use": int(g.is_confirmed.sum())} for y, g in ara.groupby("year")]}

    # ------------------------------------------------------------ 5. other clouds named next to AWS
    d["oc_any"] = d.oc.map(bool)
    d["mturk_only"] = d.svc.map(lambda x: list(x) == ["Amazon Mechanical Turk"])
    dc = d[~d.mturk_only]  # cloud comparisons: papers whose only AWS use is Mechanical Turk are left out
    comp = {"by_year": [{"y": int(y), "share": r1(100 * g.oc_any.mean()), "azure": int(g.oc.map(lambda o: "Microsoft Azure" in o).sum()),
                         "gcp": int(g.oc.map(lambda o: "Google Cloud" in o).sum()), "n": int(len(g))} for y, g in dc.groupby("y")],
            "providers": dict(collections.Counter(o for x in dc.oc for o in x).most_common(8)),
            "by_field": [{"field": f, "n": int(len(g)), "share": r1(100 * g.oc_any.mean())}
                         for f, g in dc.groupby("fld") if len(g) >= 150]}
    comp["by_field"].sort(key=lambda r: -r["share"])
    out["competitors"] = comp

    # ------------------------------------------------------------ 6. adoption delay of new services
    adopt = []
    for s, ly in LAUNCH.items():
        ys = sorted(p["y"] for p in P if s in p["svc"])
        if not ys:
            continue
        cnt = collections.Counter(ys)
        steady = next((y for y in years if y >= ly and cnt.get(y, 0) >= 3), None)
        adopt.append({"service": s, "launch": ly, "first": ys[0], "steady": steady, "lag": (steady - ly) if steady else None, "papers": len(ys),
                      "first3": sum(cnt[y] for y in range(ly, ly + 3)),
                      "by_year": [{"y": int(y), "n": cnt.get(y, 0)} for y in years if y >= ly]})
    adopt.sort(key=lambda r: (-r["papers"]))
    lags = [r["lag"] for r in adopt if r["lag"] is not None]
    out["adoption"] = adopt
    out["adoption_median_lag"] = statistics.median(lags) if lags else None

    # ------------------------------------------------------------ 7. open data
    od = collections.Counter()
    od_e, od_r = collections.Counter(), collections.Counter()
    od_fields: dict[str, collections.Counter] = collections.defaultdict(collections.Counter)
    for p in P:
        for x in p["od"]:
            od[x["name"]] += 1
            od_fields[x["name"]][p["fld"]] += 1
            if in_period(p["y"], EARLY):
                od_e[x["name"]] += 1
            if in_period(p["y"], RECENT):
                od_r[x["name"]] += 1
    out["open_data"] = {
        "papers": int(sum(1 for p in P if "D" in p["cat"])),
        "named_datasets": len(od),
        "top": [{"name": k, "papers": v, "early": od_e[k], "recent": od_r[k],
                 "fields": [f for f, _ in od_fields[k].most_common(2) if f]} for k, v in od.most_common(20)],
        "unnamed": int(sum(1 for p in P if "D" in p["cat"] and not p["od"])),
        "by_year": [{"y": int(y), "n": int(g.cat.map(lambda c: "D" in c).sum())} for y, g in d.groupby("y")],
    }

    # ------------------------------------------------------------ 8. generative AI on AWS
    gen = d[d.svc.map(lambda s: "Amazon Bedrock" in s) | (d.use == "Language models through an API (Bedrock, Nova)")]
    mc = collections.Counter()
    for s in gen.s:
        for name, rx in MODELS:
            if re.search(rx, s or ""):
                mc[name] += 1
    out["genai"] = {
        "papers": int(len(gen)),
        "by_year": [{"y": int(y), "n": int((gen.y == y).sum())} for y in years if y >= 2022],
        "models": dict(mc.most_common()),
        "fields": dict(collections.Counter(gen.fld).most_common(10)),
        "countries": dict(collections.Counter(c for x in gen.cty for c in x[:1]).most_common(10)),
        "sagemaker_by_year": [{"y": int(y), "n": int(((d.y == y) & d.svc.map(lambda s: "Amazon SageMaker" in s)).sum())} for y in years if y >= 2022],
    }

    # ------------------------------------------------------------ 9. prospects among papers that only mention AWS
    mo = inv[inv.Classification == "Mention only (not counted)"]
    how = "How AWS is cited (if only mentioned)"
    pro = {"future": "Future work or recommendation", "compare": "Comparison or reference price",
           "list": "List of cloud providers", "platform": "Only through a third-party platform that runs on AWS",
           "award": "Amazon Research Award only (no AWS credits or use)", "cited": "Used by a cited work, not by the authors"}
    out["prospects"] = {
        "mention_only": int(len(mo)),
        "reasons": {k: int((mo[how] == v).sum()) for k, v in pro.items()},
        "by_year": [{"y": int(y), **{k: int((g[how] == v).sum()) for k, v in pro.items()}} for y, g in mo.groupby("year")],
        "future_by_field": dict(collections.Counter(mo.loc[mo[how] == pro["future"], "fld"]).most_common(8)),
        "leads_union": int(((inv[how] == pro["future"]) | ((inv.compute_limit == "yes") & ~inv.is_confirmed)).sum()),
        "compute_limit": int((inv.compute_limit == "yes").sum()),
        "compute_limit_not_aws": int(((inv.compute_limit == "yes") & ~inv.is_confirmed).sum()),
        "hpc_not_aws": int(((inv.hpc_use == "yes") & ~inv.is_confirmed).sum()),
        "unnamed_service": int((d.use == "AWS named without a specific service").sum()),
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1, default=lambda x: x.item() if hasattr(x, "item") else str(x)), encoding="utf-8")
    print(f"opportunities -> {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
