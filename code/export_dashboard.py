"""Step 8: export the data the dashboard reads (dashboard/public/data/*.json).

Reads data/papers.parquet (built by code/build_tables.py) and writes small JSON files, so the
website needs no Python and rebuilds on every push:
  papers.json   every confirmed paper (U / D / C) with its evidence sentence, link and date read
  funnel.json   per year: candidates -> full text read -> AWS in the body -> read by AI -> confirmed
  meta.json     build date, method version, totals, model used, counts of mention-only reasons

Usage:
    python code/export_dashboard.py
"""

import datetime as dt
import json
import os
import math
import re
import unicodedata

import pandas as pd

import config

OUT = config.ROOT / "dashboard" / "public" / "data"
S = "Sentence describing the use (verbatim from the paper)"


# AWS Registry of Open Data: datasets named in the paper's AWS passages. Each entry: (label, registry slug, pattern).
# The slug links to https://registry.opendata.aws/<slug>/. Matching is on the passages we read, so it stays traceable.
OPEN_DATASETS = [
    ("NOAA NEXRAD weather radar", "noaa-nexrad", r"NEXRAD|WSR-88D|level[- ]II radar"),
    ("NOAA GOES satellites", "noaa-goes", r"GOES[- ]?1[6-9]|GOES\b|Geostationary Lightning Mapper|\bGLM\b|noaa-goes"),
    ("NOAA HRRR forecasts", "noaa-hrrr-pds", r"HRRR"),
    ("NOAA GEFS reforecasts", "noaa-gefs-reforecast", r"GEFS"),
    ("NOAA MRMS radar mosaic", "noaa-mrms-pds", r"MRMS"),
    ("NOAA National Water Model", "noaa-nwm-pds", r"National Water Model|\bNWM\b"),
    ("NOAA AORC precipitation", "noaa-nws-aorc", r"AORC"),
    ("NOAA UFS reforecasts", "noaa-ufs-gefsv12-reforecast", r"\bUFS\b|U\W*F\W*S\W*r"),
    ("ERA5 reanalysis", "ecmwf-era5", r"ERA5"),
    ("Sentinel-2 imagery", "sentinel-2-l2a-cogs", r"Sentinel-?2"),
    ("Landsat imagery", "usgs-landsat", r"Landsat"),
    ("Terrain Tiles elevation", "terrain-tiles", r"terrain[- ]tiles|elevatr"),
    ("ArcticDEM elevation", "pgc-arcticdem", r"ArcticDEM"),
    ("ESA WorldCover land cover", "esa-worldcover", r"WorldCover"),
    ("NASA NEX-GDDP-CMIP6 climate", "nex-gddp-cmip6", r"NEX-GDDP"),
    ("WUS-D3 downscaled climate", "wrf-cmip6", r"WUS-?D3|wrf-cmip6"),
    ("Solar Dynamics Observatory (SDOML)", "sdoml-fdl", r"SDOML"),
    ("1000 Genomes", "1000-genomes", r"1000 ?G(enomes)?\b|1000genomes"),
    ("Human Pangenome (HPRC)", "hpgp-data", r"Pangenom|HPRC"),
    ("NCBI SRA mirror", "ncbi-sra", r"\bSRA\b"),
    ("3000 Rice Genomes", "3kricegenome", r"3000 Rice|3K ?RG"),
    ("Tabula Muris", "tabula-muris", r"Tabula Muris"),
    ("Cell Painting Gallery", "cellpainting-gallery", r"Cell ?Painting|cpg0016|JUMP[-–]CP"),
    ("Human Connectome Project", "hcp-openaccess", r"Human Connectome|\bHCP\b"),
    ("FCP-INDI / Healthy Brain Network", "fcp-indi", r"fcp-indi|Healthy Brain Network|\bHBN\b"),
    ("Allen Institute neural data", "allen-nd-open-data", r"aind-open-data|ExA-SPIM"),
    ("CCLE cancer cell lines", "ccle", r"\bCCLE\b"),
    ("OpenFold training set", "openfold", r"OpenFold"),
    ("SG-NEx nanopore RNA", "sg-nex-data", r"SG-NEx"),
    ("CSE-CIC-IDS2018 cyber defence", "cse-cic-ids2018", r"CSE-CIC-IDS2018|IDS-?2018"),
    ("YFCC100M images", "multimedia-commons", r"YFCC"),
    ("LADI disaster imagery", "ladi", r"\bLADI\b"),
    ("AWS Public Blockchain data", "aws-public-blockchain", r"Public Blockchain"),
    ("OpenAlex scholarly graph", "openalex", r"registry\.opendata\.aws/openalex"),
    ("Software Heritage graph", "software-heritage", r"softwareheritage|Software Heritage"),
    ("PubMed Central open access", "ncbi-pmc", r"PubMed Central"),
    ("iNaturalist", "inaturalist-open-data", r"iNaturalist"),
    ("US Census TIGER", "tiger", r"/tiger/|TIGER/Line"),
    ("IRS 990 nonprofit filings", "irs990", r"e-filing|501\(c\)"),
    ("Pacific Sound", "pacific-sound", r"pacific-sound"),
]
OD_RE = [(lab, slug, re.compile(pat, re.I)) for lab, slug, pat in OPEN_DATASETS]
REGISTRY = re.compile(r"registry\.\s?opendata\.aws/\s?([a-z0-9][a-z0-9-]+)", re.I)
OTHER_CLOUDS = [("Microsoft Azure", r"\bAzure\b"), ("Google Cloud", r"Google Cloud|\bGCP\b|Google Compute Engine|BigQuery"),
                ("IBM Cloud", r"IBM Cloud|Bluemix"), ("Oracle Cloud", r"Oracle Cloud|\bOCI\b"),
                ("Alibaba Cloud", r"Alibaba Cloud|Aliyun"), ("DigitalOcean", r"DigitalOcean")]
OC_RE = [(lab, re.compile(pat)) for lab, pat in OTHER_CLOUDS]


def open_datasets(texts: list[str]) -> list[dict]:
    found = {}
    for t in texts:
        for lab, slug, rx in OD_RE:
            if rx.search(t):
                found.setdefault(slug, lab)
        for slug in REGISTRY.findall(t):
            slug = slug.lower().rstrip("-")
            if slug not in found and not any(slug == s for _, s, _ in OD_RE):
                found[slug] = slug.replace("-", " ")
    return [{"name": v, "slug": k} for k, v in found.items()]


def wilson(k: int, n: int, z: float = 1.96) -> list[float] | None:
    if not n:
        return None
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(p, 4), round(max(0, c - h), 4), round(min(1, c + h), 4)]


def short_field(f: str) -> tuple[str, str, str]:
    parts = [p.strip() for p in str(f or "").split(">")]
    parts += [""] * (3 - len(parts))
    return parts[0], parts[1], parts[2]


def main() -> None:
    p = pd.read_parquet(config.DATA / "papers.parquet")
    OUT.mkdir(parents=True, exist_ok=True)

    conf = p[p.is_confirmed]
    # AI model that read each paper, from the per-batch record (readings_*.parquet, same evidence passage as the inventory)
    r = pd.concat([pd.read_parquet(f) for f in sorted((config.DATA / "reading").glob("readings_*.parquet"))])
    r = r[r.evidence_mention_id.isin(set(conf.evidence_mention_id))].drop_duplicates("evidence_mention_id", keep="last")
    model = r.set_index("evidence_mention_id").reader_model.map(
        lambda m: "Claude Opus 5.5" if "opus" in str(m).lower() else "Claude Sonnet 5.5" if "sonnet" in str(m).lower()
        else "Claude Haiku 5.5" if "haiku" in str(m).lower() else str(m or "")).to_dict()
    # every passage of the paper (all its versions) that we read: used to name open datasets and other clouds
    m = pd.read_parquet(config.DATA / "mentions.parquet", columns=["mention_id", "openalex_id", "sentence"])
    by_paper = m.groupby("openalex_id").sentence.apply(list).to_dict()
    owner = m.set_index("mention_id").openalex_id.to_dict()

    rows = []
    for d in conf.to_dict("records"):
        texts = [unicodedata.normalize("NFKC", str(t)) for t in [str(d[S] or "")] + by_paper.get(d["openalex_id"], []) + by_paper.get(owner.get(d["evidence_mention_id"]), [])]
        joined = " ".join(texts)
        domain, field, subfield = short_field(d["Field of knowledge (OpenAlex)"])
        cats = [c for c, k in (("U", "is_used"), ("D", "is_open_data"), ("C", "is_credits")) if d[k]]
        rows.append({
            "id": d["openalex_id"], "y": int(d["year"]), "date": d["Date"], "t": d["Title"],
            "link": d["DOI / link"], "pdf": d["PDF"], "cat": cats, "conf": d["Confidence"],
            "svc": [s for s in str(d["AWS services"]).split(", ") if s and s != "AWS credits / support"
                    and not s.startswith("AWS open data")],
            "s": d[S], "sec": d["evidence_section"], "read": d["date_read"],
            "use": d["Type of use (confirmed uses)"], "how": d["How the use is described (confirmed uses)"], "det": d["Details given in the sentence"],
            "dom": domain, "fld": field, "sub": subfield,
            "fa": d["First author"], "faAff": d["First author affiliation"], "la": d["Last author"], "laAff": d["Last author affiliation"],
            "cty": [c for c in str(d["First author country"]).split("; ") if c], "ctyL": [c for c in str(d["Last author country"]).split("; ") if c],
            "inst": d["First author institution type"], "fund": d["Funder (OpenAlex + AWS credits)"], "venue": d["Journal / venue"], "vtype": d["Venue type"], "pub": d["Publisher"],
            "oa": d["Open-access status"], "pre": d["Also on a preprint server"] == "yes", "edge": d["edge_rule"], "type": d["publication_type"],
            "w": float(d["sample_weight"]), "model": model.get(d["evidence_mention_id"]) or None,
            "od": open_datasets(texts) if d["is_open_data"] else [],
            "oc": [lab for lab, rx in OC_RE if rx.search(joined)],
        })
    def clean(v):  # NaN / None from pandas -> JSON null (bare NaN is not valid JSON)
        if isinstance(v, float) and v != v:
            return None
        if isinstance(v, list):
            return [clean(x) for x in v]
        return v
    rows = [{k: clean(v) for k, v in r.items()} for r in rows]
    (OUT / "papers.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":"), allow_nan=False),
                                     encoding="utf-8")

    def funnel(g: pd.DataFrame) -> dict:
        cls = g.Classification
        return {
            "candidates": len(g),
            "text_read": int(g.full_text_status.isin(["ok", "text_without_aws"]).sum()),
            # a paper read by AI necessarily had an AWS passage in its body (possibly from another version)
            "aws_in_body": int(((g.n_aws_mentions_body > 0) | (g.Method == "Read by AI")).sum()),
            "only_refs": int((cls == "Only in the reference list").sum()),
            "ai_read": int((g.Method == "Read by AI").sum()),
            "confirmed": int(g.is_confirmed.sum()),
            "used": int(g.is_used.sum()), "open_data": int(g.is_open_data.sum()), "credits": int(g.is_credits.sum()),
            "mention_only": int((cls == "Mention only (not counted)").sum()),
            "awaiting_ai": int((cls == "Not analysed: awaiting AI reading").sum()),
            "not_downloaded": int(cls.isin(["Not analysed: not yet downloaded",
                                            "Not analysed: text downloaded, passages not yet shared"]).sum()),
            "no_open_text": int(cls.isin(["Not analysed: no open full text", "Not analysed: download failed"]).sum()),
        }
    fun = [{"y": int(y), **funnel(g)} for y, g in p.groupby("year")]
    (OUT / "funnel.json").write_text(json.dumps(fun, separators=(",", ":")), encoding="utf-8")

    reasons = p.loc[p.Classification == "Mention only (not counted)", "How AWS is cited (if only mentioned)"]
    meta = {
        "built": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "method_version": config.METHOD_VERSION,
        "totals": funnel(p),
        "mention_reasons": reasons[reasons != ""].value_counts().to_dict(),
        "sources": "OpenAlex (search and metadata); open full texts from PubMed Central, publishers' open-access PDFs, "
                   "Unpaywall, Semantic Scholar, repositories, arXiv and CORE",
        "status": "complete: all 6 slices, arXiv and CORE downloaded; every paper with an AWS passage in its body read by AI",
        "data_to": str(p.date_metadata_retrieved.max())[:10],  # OpenAlex harvest date: the current year is partial
        "share_read": round(float(p.full_text_status.isin(["ok", "text_without_aws"]).mean()), 4),
        # AWS rulings of 15 Nov 2026: Amazon Research Award collected but not counted as credits;
        # Mechanical Turk counts, but MTurk papers that do not mention AWS were not harvested (population below)
        "amazon_research_award_papers": int(p.amazon_research_award.eq("yes").sum()) if "amazon_research_award" in p else 0,
        "mturk_population_openalex": int(pd.read_csv(config.DATA / "sizing" / "mturk_population.csv").iloc[:, 1].sum()),
    }
    (OUT / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")

    # Compact index of every candidate for the "Check a paper" tool: [openalex id, doi or "", year, status code]
    CODES = {"Used AWS": "C", "AWS credits / support": "C", "AWS open data": "C", "Mention only (not counted)": "M",
             "Only in the reference list": "R", "Not analysed: AWS term not found in the open text": "N",
             "Not analysed: no open full text": "X", "Not analysed: download failed": "X"}
    def code(c: str) -> str:
        return "C" if c.startswith(("Used AWS", "AWS open data", "AWS credits")) else CODES.get(c, "P")  # P = pending
    link = p["DOI / link"].fillna("")
    doi = link.where(link.str.startswith("https://doi.org/"), "").str.replace("https://doi.org/", "", regex=False).str.lower()
    idx = [[i.replace("W", "", 1), d, int(y), code(c)] for i, d, y, c in
           zip(p.openalex_id, doi, p.year, p.Classification)]
    (OUT / "candidates.json").write_text(json.dumps({"legend": {
        "C": "confirmed use (see its page)", "M": "read: AWS only mentioned, not counted",
        "R": "read: AWS only in the reference list", "N": "read: no AWS term in the open text",
        "X": "no open full text we could read", "P": "not read yet (download or AI reading pending)"},
        "rows": idx}, separators=(",", ":")), encoding="utf-8")

    # Human gold set: precision and recall of the AI reading with Wilson 95 % intervals (pending until scored)
    gs = config.ROOT / "quality" / "gold_scores.json"
    gold = {"status": "pending", "note": "Human gold set being labelled; scores published after it is complete."}
    if gs.exists():
        g = json.loads(gs.read_text(encoding="utf-8"))
        gold = {"status": "scored", "n": g["n"], "agreement": g["agreement"], "date": g["date"], "categories": {
            c: {"precision": wilson(v["tp"], v["tp"] + v["fp"]), "recall": wilson(v["tp"], v["tp"] + v["fn"]), **v}
            for c, v in g["categories"].items()}}
        if g.get("whole_pipeline"):  # wave 2: every pipeline outcome sampled (quality report, "Whole pipeline")
            gold["whole_pipeline"] = g["whole_pipeline"]
    (OUT / "gold.json").write_text(json.dumps(gold, indent=1), encoding="utf-8")

    # Data releases: one entry per change of the published numbers (kept in the repository, appended here)
    rel_file = config.ROOT / "data" / "releases.json"
    rels = json.loads(rel_file.read_text(encoding="utf-8")) if rel_file.exists() else []
    t = meta["totals"]
    entry = {"date": dt.date.today().isoformat(), "method_version": config.METHOD_VERSION, "candidates": t["candidates"],
             "text_read": t["text_read"], "confirmed": t["confirmed"], "share_read": meta["share_read"],
             "gold_set": gold["status"]}
    keys = ("method_version", "candidates", "text_read", "confirmed", "gold_set")
    if not rels or any(rels[-1].get(k) != entry[k] for k in keys):
        entry["version"] = f"0.{len(rels) + 1}"
        entry["note"] = os.environ.get("RELEASE_NOTE", "")
        rels.append(entry)
        rel_file.write_text(json.dumps(rels, indent=1), encoding="utf-8")
    (OUT / "releases.json").write_text(json.dumps(rels, indent=1), encoding="utf-8")
    print(f"{len(rows):,} confirmed papers, {len(fun)} years -> {OUT}")


if __name__ == "__main__":
    main()
