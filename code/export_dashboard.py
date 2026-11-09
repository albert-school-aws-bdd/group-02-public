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

import pandas as pd

import config

OUT = config.ROOT / "dashboard" / "public" / "data"
S = "Sentence describing the use (verbatim from the paper)"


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
    rows = []
    for d in conf.to_dict("records"):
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
        "status": "provisional: downloads and AI reading still running",
        "data_to": str(p.date_metadata_retrieved.max())[:10],  # OpenAlex harvest date: the current year is partial
        "share_read": round(float(p.full_text_status.isin(["ok", "text_without_aws"]).mean()), 4),
    }
    (OUT / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(rows):,} confirmed papers, {len(fun)} years -> {OUT}")


if __name__ == "__main__":
    main()
