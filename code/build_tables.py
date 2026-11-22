"""Step 6: assemble the deliverable tables from everything the team has produced.

Inputs (all optional except the candidates; missing pieces simply show up as "Not analysed"):
  data/candidates/candidates_2016_2026.parquet       OpenAlex metadata of every candidate work
  data/shared/*/fetch_log.jsonl, data/interim/fetch_log*.jsonl     provenance of every full text
  data/shared/*/mentions.parquet, data/interim/mentions_*.parquet  AWS passages cut from the texts
  data/shared/*/rules.parquet,    data/interim/rules_*.parquet     rules pre-filter per work
  data/reading/readings_*.parquet                                  AI readings (skills/aws-paper-reader)
  data/sizing/harvest_log.csv                                      population per query family and year

Outputs (Parquet, plus one CSV per year in data/csv/; see data/data_dictionary.md):
  data/papers.parquet      one row per paper: the kit's 31 fields + year, source, method_version, date_read, extras
  data/mentions.parquet    one row per AWS mention: sentence (passage), section, link, date read
  data/duplicates.csv      works merged into another version of the same paper (DOI or title match)

Usage:
    python code/build_tables.py
"""

import difflib
import os
import json
import re

import pandas as pd
import pycountry

import config
from extract_mentions import AWS_RE, MTURK_RE

DATA = config.DATA
MAX_WINDOW = 1500   # longer passages (several hits merged) are cut around each hit before reading
HALF = 350          # characters kept on each side of a hit when cutting
SENTENCE_MAX = 500  # field 8, as in the pilot

# ------------------------------------------------------------------ vocabularies (kit doc 03)

CAT_LABEL = {"U": "Used AWS", "D": "AWS open data", "C": "AWS credits / support"}
CONFIRMED = "Used AWS|AWS open data|AWS credits / support"
NOT_COUNTED = "Mention only (not counted)"
ONLY_REFS = "Only in the reference list"
NA_DOWNLOAD = "Not analysed: download failed"
NA_NO_OA = "Not analysed: no open full text"
NA_NO_TERM = "Not analysed: AWS term not found in the open text"
NA_PENDING = "Not analysed: not yet downloaded"
NA_NOT_PROCESSED = "Not analysed: text downloaded, passages not yet shared"
NA_AWAIT_AI = "Not analysed: awaiting AI reading"

REASON_TEXT = {
    "P": "List of cloud providers", "R": "Technical reference or description of a service",
    "S": "Architecture example", "K": "Comparison or reference price", "F": "Future work or recommendation",
    "E": "AWS as a company, market or programme (incl. Mechanical Turk)", "D": "Dataset cited but not used",
    "X": "False positive (AWS means something else)", "N": "Only in references / no AWS mention left",
    "A": "AWS only as affiliation or staff thanked", "W": "Used by a cited work, not by the authors",
    "T": "Only through a third-party platform that runs on AWS", "G": "Amazon Research Award only (no AWS credits or use)",
}
ARA_RE = re.compile(r"Amazon[^.]{0,30}(?:Research|Faculty|Machine Learning)[^.]{0,15}Awards?", re.I)
INST_TYPE = {"education": "University / education", "company": "Company", "facility": "Research facility / institute",
             "nonprofit": "Non-profit", "government": "Government", "healthcare": "Hospital / healthcare"}
VENUE_TYPE = {"journal": "Journal", "repository": "Preprint server / repository", "conference": "Conference proceedings",
              "book series": "Book series", "ebook platform": "Book"}
FAMILY_TEXT = {
    "aws_phrases": "AWS phrases (full-text search)", "aws_phrases_exact": "AWS phrases (exact full-text search)",
    "aws_funder": "AWS / Amazon listed as funder", "aws_bare": "bare 'AWS' (random sample)",
    "aws_bare_ff": "bare 'AWS' near a false-friend word (random sample)", "aws_theses": "theses (random sample)",
    "mturk": "Mechanical Turk",
}
SAMPLED = {"aws_bare", "aws_bare_ff", "aws_theses"}

TYPE_RULES = [  # kit doc 03: "Type of use" chosen by rules in this order
    ("Quantum computing (Braket)", r"Braket"),
    ("Language models through an API (Bedrock, Nova)", r"Bedrock|Amazon Nova|Amazon Titan"),
    ("Machine-learning training or inference (SageMaker, GPUs, Trainium)",
     r"SageMaker|Trainium|Inferentia|\b[pg]\d[a-z]?\.\d{0,3}x?large"),
    ("Benchmarks and experiments on EC2 machines", r"(?i:\bEC2\b)|Elastic Compute Cloud|[a-z]{1,4}\d[a-z]{0,4}\.\d{0,3}x?large"),
    ("Deploying an application (serverless, containers, databases, AI APIs)",
     r"\bLambda\b|\bECS\b|\bEKS\b|Fargate|DynamoDB|\bRDS\b|API Gateway|Beanstalk|Rekognition|Comprehend|Transcribe|Textract|Polly|\bLex\b|IoT"),
    ("Storing and processing data (S3, Glue, Athena…)", r"\bS3\b|Glue|Athena|Redshift|\bEMR\b|Kinesis|Glacier|Batch"),
    ("Monitoring and security", r"CloudWatch|CloudTrail|GuardDuty|\bIAM\b|\bKMS\b"),
]
DETAIL_RULES = [
    ("Machine / instance type", r"\b[a-z]{1,4}\d[a-z]{0,4}\.(?:\d{0,3}x?large|medium|small|micro|nano|metal)\b"),
    ("AWS region", r"\b(?:us|eu|ap|ca|sa|me|af|il|mx)-(?:east|west|north|south|central|northeast|southeast|northwest|southwest)-\d\b"),
    ("Model name", r"\bClaude\b|Amazon (?:Titan|Nova)|\bLlama\b|\bMistral\b|Jurassic|Cohere Command"),
    ("Cost", r"(?:US)?\$\s?\d|\bUSD\s?\d|\d\s?(?:USD|dollars)\b"),
]


# ------------------------------------------------------------------ helpers

def country_name(codes: str) -> str:
    out = []
    for c in str(codes or "").split(";"):
        c = c.strip()
        if c:
            hit = pycountry.countries.get(alpha_2=c)
            out.append(getattr(hit, "common_name", None) or (hit.name if hit else c))
    return "; ".join(dict.fromkeys(out))


def inst_type(v: str) -> str:
    types = [INST_TYPE.get(t.strip(), "Other") for t in str(v or "").split(";") if t.strip()]
    return "; ".join(dict.fromkeys(types))


def norm_title(t: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", str(t or "").lower())


def surname(name: str) -> str:
    parts = re.sub(r"[^\w\s-]", "", str(name or "")).lower().split()
    return parts[-1] if parts else ""


def type_of_use(cats: set, text: str) -> str:
    if "D" in cats and "U" not in cats:
        return "AWS open data"
    if cats == {"C"}:
        return "Credits or support only"
    for label, pat in TYPE_RULES:
        if re.search(pat, text):
            return label
    return "AWS open data" if "D" in cats else "AWS named without a specific service"


def details_from(text: str) -> str:
    return ", ".join(label for label, pat in DETAIL_RULES if re.search(pat, text))


def classification(cats: set) -> str:
    return " + ".join(CAT_LABEL[c] for c in "UDC" if c in cats)


# ------------------------------------------------------------------ loading
#
# Every output of a run carries an "origin": the computer run that produced it (shared/<tag>/ or
# interim/*_<tag>). A work's passages, rules and AI reading are used only when they come from the same
# origin as the fetch-log entry kept for that work, so the passage, its link and its date always match.

STATUS_RANK = {"ok": 0, "text_without_aws": 1, "download_failed": 2, "error": 2, "no_open_fulltext": 3,
               "pending_arxiv": 4}
SAMPLE_ORIGIN = "candidates_sample"  # the test run on the 636-work sample (same population, kept)


def origin_of(path) -> str:
    if path.parent.parent.name == "shared":
        return path.parent.name
    stem = path.stem  # interim files
    for pre in ("fetch_log_", "mentions_", "rules_", "readings_"):
        if stem.startswith(pre):
            return stem[len(pre):]
    return SAMPLE_ORIGIN if stem == "fetch_log" else stem


def load_logs() -> pd.DataFrame:
    files = sorted((DATA / "shared").glob("*/fetch_log*.jsonl")) + sorted((DATA / "interim").glob("fetch_log*.jsonl"))
    rows = [{**json.loads(x), "origin": origin_of(f)} for f in files for x in f.open(encoding="utf-8") if x.strip()]
    log = pd.DataFrame(rows)
    if log.empty:
        return pd.DataFrame(columns=["openalex_id", "status", "text_source", "text_url", "date_read", "origin"])
    log["_d"] = pd.to_datetime(log.date_read, utc=True, errors="coerce", format="ISO8601")
    log["_r"] = log.status.map(STATUS_RANK).fillna(5)
    # Best outcome first (a later failure never hides an earlier success), then the latest reading.
    log = log.sort_values(["openalex_id", "_r", "_d"], ascending=[True, True, False], kind="stable")
    return log.drop_duplicates("openalex_id").drop(columns=["_d", "_r"]).reset_index(drop=True)


def load_parquets(pattern_shared: str, pattern_interim: str) -> pd.DataFrame:
    files = sorted((DATA / "shared").glob(pattern_shared)) + sorted((DATA / "interim").glob(pattern_interim))
    parts = [pd.read_parquet(f).assign(source_file=str(f.relative_to(config.ROOT)), origin=origin_of(f)) for f in files]
    return pd.concat(parts, ignore_index=True) if parts else pd.DataFrame()


def keep_matching(df: pd.DataFrame, log: pd.DataFrame) -> pd.DataFrame:
    """Keep only rows produced by the same run as the log entry kept for their work."""
    if df.empty:
        return df
    win = dict(zip(log.openalex_id, log.origin))
    df = df[df.openalex_id.map(win) == df.origin]
    return df.drop_duplicates([c for c in ("mention_id", "openalex_id") if c in df][:1], keep="last")


def locate(w: str, sentence: str):
    """Span of an evidence sentence inside a passage, ignoring whitespace differences (None if absent)."""
    words = str(sentence or "").split()
    if not words:
        return None
    h = re.search(r"\s+".join(re.escape(x) for x in words), w)
    return (h.start(), h.end()) if h else None


def split_long(m: pd.DataFrame, keep: dict | None = None) -> pd.DataFrame:
    """Cut passages longer than MAX_WINDOW around their hits, so every passage stays readable.
    Pieces are verbatim, non-overlapping slices of the original passage (mention_id gets a .k suffix).
    `keep` maps a passage id to the evidence sentences read in it: a piece is always kept around each of them,
    so every confirmed paper's sentence stays inside its own passage."""
    keep = keep or {}
    out = []
    for r in m.itertuples(index=False):
        d = r._asdict()
        w = d["window"]
        if len(w) <= MAX_WINDOW:
            out.append(d)
            continue
        rx = MTURK_RE if d["is_mturk"] else AWS_RE
        kept = [x for x in (locate(w, snt) for snt in keep.get(d["mention_id"], [])) if x]
        hits = [(h.start(), h.end()) for h in rx.finditer(w)] + kept
        spans = []
        for hs, he in sorted(hits):
            s, e = max(0, hs - HALF), min(len(w), he + HALF)
            if spans and s <= spans[-1][1] and e - spans[-1][0] <= MAX_WINDOW:
                spans[-1][1] = e
            else:
                if spans:
                    s = max(s, spans[-1][1])  # never repeat text already in the previous piece
                spans.append([s, e])
        if not spans:  # cannot happen in practice; keep the start of the passage
            spans = [[0, MAX_WINDOW]]
        for ks, ke in kept:  # an evidence sentence is never split between two pieces
            for i, sp in enumerate(spans):
                if sp[0] <= ks < sp[1] and ke > sp[1]:
                    sp[1] = ke
                    for nxt in spans[i + 1:]:
                        nxt[0] = max(nxt[0], ke)
            spans = [sp for sp in spans if sp[1] > sp[0]]
        for k, (s, e) in enumerate(spans):
            piece = w[s:e]
            terms = "; ".join(dict.fromkeys(x.group(0) for x in rx.finditer(piece)))
            out.append({**d, "mention_id": f"{d['mention_id']}.{k}", "window": piece,
                        "char_pos": d["char_pos"] + s, "matched_terms": terms or d["matched_terms"]})
    return pd.DataFrame(out)


def load_mentions(log: pd.DataFrame, split: bool = True) -> pd.DataFrame:
    m = keep_matching(load_parquets("*/mentions.parquet", "mentions_*.parquet"), log)
    return split_long(m) if (len(m) and split) else m


def load_readings(m: pd.DataFrame) -> pd.DataFrame:
    """AI readings; one is kept only if its evidence passage belongs to the passages kept for that work."""
    files = sorted((DATA / "reading").glob("readings_*.parquet"))
    if not files:
        return pd.DataFrame()
    r = pd.concat([pd.read_parquet(f) for f in files], ignore_index=True)
    if os.environ.get("G02_MTURK", "1") == "0":  # release v0.3: readings made before the Mechanical Turk pass
        r = r[r.date_read.astype(str).str[:10] < config.MTURK_PASS_DATE]
    r["edge_rule"] = r.get("edge_rule", pd.Series("", index=r.index)).fillna("").replace("none", "")
    ids = set(m.mention_id) | {x.rsplit(".", 1)[0] for x in m.mention_id if "." in x} if len(m) else set()
    ok = r.evidence_mention_id.isin(ids) | ((r.categories == "M") & r.openalex_id.isin(set(m.openalex_id) if len(m) else set()))
    r = r[ok]
    r["_d"] = pd.to_datetime(r.date_read, utc=True, errors="coerce")
    return r.sort_values(["_d", "reading_batch"], kind="stable").drop_duplicates("openalex_id", keep="last").drop(columns="_d")


def sample_weights(c: pd.DataFrame) -> pd.Series:
    """Design weight: works found ONLY by a sampled query family stand for population / sample works
    of their family and year (non-response is corrected in the quality report, not here)."""
    h = pd.read_csv(DATA / "sizing" / "harvest_log.csv")
    size = {"aws_bare": config.BARE_SAMPLE_PER_YEAR, "aws_bare_ff": config.BARE_FF_SAMPLE_PER_YEAR,
            "aws_theses": config.THESES_SAMPLE_PER_YEAR}
    h = h[h["query"].isin(SAMPLED)]
    h = h[h["sample"] == h["query"].map(size)].drop_duplicates(["query", "year"], keep="last")  # the real run, not the test
    w = {(q, y): p / min(s, p) for q, y, p, s in zip(h["query"], h.year, h.population, h["sample"]) if s and p}
    fams = c.found_with.str.split("; ")

    def weight(f, y):
        if any(x not in SAMPLED for x in f):
            return 1.0
        return min(w.get((x, y), 1.0) for x in f)
    return pd.Series([weight(f, y) for f, y in zip(fams, c.year)], index=c.index)


# ------------------------------------------------------------------ assembling

AI_TYPE_TO_KIT = {  # the reader's short labels -> the kit's labels (doc 03); three finer types are kept as is
    "Deploying an application": "Deploying an application (serverless, containers, databases, AI APIs)",
    "AI services through an API (Rekognition, Polly, Transcribe, Comprehend…)":
        "Deploying an application (serverless, containers, databases, AI APIs)",
    "Language models through an API": "Language models through an API (Bedrock, Nova)",
    "Machine-learning training or inference": "Machine-learning training or inference (SageMaker, GPUs, Trainium)",
    "Storing and processing data": "Storing and processing data (S3, Glue, Athena…)",
    "Quantum computing": "Quantum computing (Braket)",
    "AI services through an API": "Deploying an application (serverless, containers, databases, AI APIs)",
    "AI services through an API (Rekognition, Polly, Transcribe…)": "Deploying an application (serverless, containers, databases, AI APIs)",
    "AI services through an API (Rekognition...)": "Deploying an application (serverless, containers, databases, AI APIs)",
    "AWS named without a specific service.": "AWS named without a specific service",
}
HOW_FIX = {"Description of system architecture": "Description of the system architecture"}


def analyse(c: pd.DataFrame, log: pd.DataFrame, m: pd.DataFrame, rules: pd.DataFrame, rd: pd.DataFrame) -> pd.DataFrame:
    L = log.set_index("openalex_id")
    R = keep_matching(rules, log).set_index("openalex_id") if len(rules) else pd.DataFrame()
    D = rd.set_index("openalex_id") if len(rd) else pd.DataFrame()
    mid_sec = dict(zip(m.mention_id, m.section)) if len(m) else {}
    mid_sec.update({k.rsplit(".", 1)[0]: v for k, v in mid_sec.items() if "." in k})  # ids read before the cut
    mturk_ids = set(m.loc[m.is_mturk, "openalex_id"]) if len(m) else set()
    # Amazon Research Award named in the paper's passages (AWS ruling 15 Nov 2026: collected, not counted as credits)
    ara_ids = set(m.loc[m.window.str.contains(ARA_RE, na=False), "openalex_id"]) if len(m) else set()

    rows = []
    for oid in c.openalex_id:
        st = L.loc[oid] if oid in L.index else None
        status = st["status"] if st is not None else None
        a = {"openalex_id": oid, "fetch_status": status or "not_yet_fetched", "mturk_mentioned": oid in mturk_ids,
             "amazon_research_award": oid in ara_ids}
        if status in ("ok", "text_without_aws"):  # provenance only for texts actually read
            a.update(text_source=st["text_source"], text_url=st["text_url"], date_read=str(st["date_read"])[:10])
        rr = R.loc[oid] if len(R) and oid in R.index else None
        if rr is not None:
            a.update(rules_class=rr.rules_class, n_aws_mentions_body=int(rr.n_aws_windows_body),
                     n_aws_mentions_refs=int(rr.n_aws_windows_refs),
                     cloud_signal="yes" if rr.cloud_keywords else "", cloud_keywords=rr.cloud_keywords,
                     hpc_use="yes" if rr.hpc_use else "", compute_limit="yes" if rr.compute_limit else "")
        ev = D.loc[oid] if len(D) and oid in D.index else None

        if ev is not None:  # only an AI reading confirms a paper; the rules are a pre-filter
            cats = set(str(ev.categories).split(",")) - {""}
            confirmed = cats & set("UDC")
            a.update(method="Read by AI", confidence=ev.confidence, ai_categories=ev.categories,
                     evidence_mention_id=ev.evidence_mention_id, evidence_section=mid_sec.get(ev.evidence_mention_id),
                     sentence=str(ev.evidence_sentence or "")[:SENTENCE_MAX], edge_rule=ev.edge_rule,
                     reading_method_version=ev.method_version, reader_model=ev.reader_model,
                     date_ai_read=ev.date_read, mturk_used="yes" if ev.get("mturk") else "")
            if ev.get("hpc"):
                a["hpc_use"] = "yes"
            if ev.get("limit"):
                a["compute_limit"] = "yes"
            if confirmed:
                svc = [s.strip() for s in re.split(r"[;,]", str(ev.services or "")) if s.strip()]
                text = f"{ev.evidence_sentence} {ev.services}"
                a.update(classification=classification(confirmed), services="; ".join(svc),
                         type_of_use=AI_TYPE_TO_KIT.get(ev.type_of_use, ev.type_of_use) or type_of_use(confirmed, text),
                         how_described=HOW_FIX.get(ev.how_cited, ev.how_cited) or "", details=details_from(f"{ev.evidence_sentence} {ev.details}"),
                         instance_details=ev.details)
            else:
                a.update(classification=NOT_COUNTED, how_mentioned=REASON_TEXT.get(ev.reason_if_m, ""),
                         reason_letter=ev.reason_if_m)
        elif rr is not None:
            a["classification"] = {"no_aws_hit": NA_NO_TERM, "not_in_body": ONLY_REFS}.get(rr.rules_class, NA_AWAIT_AI)
        else:
            a["classification"] = {"ok": NA_NOT_PROCESSED, "text_without_aws": NA_NO_TERM,
                                   "no_open_fulltext": NA_NO_OA, "download_failed": NA_DOWNLOAD,
                                   "error": NA_DOWNLOAD}.get(status, NA_PENDING)
        rows.append(a)
    return pd.DataFrame(rows)


def title_sim(a: str, b: str) -> float:
    return difflib.SequenceMatcher(None, norm_title(a), norm_title(b)).ratio()


def dedupe(c: pd.DataFrame, an: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Merge records of the same paper, conservatively:
    - two records with the same DOI AND a similar title (>= 0.8): duplicate OpenAlex records;
    - a preprint (or a thesis copy) with the published version that has the same long title and first-author
      surname. Distinct published versions (journal vs conference) are never merged with each other.
    The published version keeps the row; the best analysis among the versions is used (titles are similar)."""
    df = c.merge(an, on="openalex_id")
    T = dict(zip(df.openalex_id, df.title))
    target, match = {}, {}  # merged id -> the id it is merged into

    doi = df.doi.str.lower().str.replace("https://doi.org/", "", regex=False)
    type_rank = {"article": 0, "conference-paper": 1, "dissertation": 2, "preprint": 3}
    df["_t"] = df.type.map(type_rank).fillna(4)
    for _, g in df[doi.notna()].groupby(doi[doi.notna()]):
        if len(g) > 1:
            g = g.sort_values(["_t", "publication_date"])
            head = g.openalex_id.iloc[0]
            for o in g.openalex_id.iloc[1:]:
                if title_sim(T[head], T[o]) >= 0.8:
                    target[o], match[o] = head, "same DOI"
    key = df.title.map(norm_title) + "|" + df.first_author.map(surname)
    long_title = (df.title.map(norm_title).str.len() >= 30) & df.first_author.notna()
    for _, g in df[long_title & ~df.openalex_id.isin(target)].groupby(key[long_title]):
        if len(g) < 2:
            continue
        pub = g[g.type != "preprint"].sort_values(["_t", "publication_date"])
        pre = g[g.type == "preprint"].sort_values("publication_date")
        head = pub.openalex_id.iloc[0] if len(pub) else pre.openalex_id.iloc[0]
        for o in pre.openalex_id:
            if o != head:
                target[o], match[o] = head, "preprint with the same title and first author"
    root = lambda o: root(target[o]) if o in target else o  # noqa: E731 (chains are at most 2 long)
    df["group"] = df.openalex_id.map(root)

    cls_rank = df.classification.map(lambda v: 0 if re.match(CONFIRMED, str(v)) else 1 if v == NOT_COUNTED
                                     else 2 if v == ONLY_REFS else 3 if v.startswith("Not analysed: awaiting") else 4)
    df["_c"] = cls_rank
    primary = df.set_index("openalex_id").loc[df.group.unique()].reset_index().set_index("openalex_id", drop=False).openalex_id
    best = df.sort_values(["_c", "_t"]).drop_duplicates("group").set_index("group").openalex_id
    analysis_cols = [col for col in an.columns if col != "openalex_id"]
    A = df.set_index("openalex_id")
    papers = A.loc[primary.values].reset_index()
    papers["group"] = papers.openalex_id
    papers["other_versions"] = ""
    papers["evidence_from_version"] = ""
    pos = {g: i for i, g in enumerate(papers.group)}
    for g, members in df[df.group.duplicated(keep=False)].groupby("group"):
        i, bid = pos[g], best[g]
        if bid != g:  # another version of the same paper was read: use its evidence
            for k in analysis_cols:
                papers.at[i, k] = A.at[bid, k]
            papers.at[i, "evidence_from_version"] = bid
        papers.at[i, "other_versions"] = "; ".join(o for o in members.openalex_id if o != g)
        papers.at[i, "also_on_preprint_server"] = bool(papers.at[i, "also_on_preprint_server"]) or (
            (members.type == "preprint").any() and papers.at[i, "type"] != "preprint")
        papers.at[i, "found_with"] = "; ".join(dict.fromkeys(f for v in members.found_with for f in v.split("; ")))
        papers.at[i, "sample_weight"] = members.sample_weight.min()
    dups = df[df.openalex_id != df.group][["openalex_id", "doi", "title", "year", "type", "group"]].rename(
        columns={"group": "duplicate_of"})
    dups["match"] = dups.openalex_id.map(match)
    return papers, dups


def to_kit(p: pd.DataFrame) -> pd.DataFrame:
    """The 31 fields of kit doc 03, in order, then the required extra fields, then our extra fields."""
    cats = p.classification.fillna("")
    is_c = cats.str.contains("credits")
    confirmed = cats.str.match(CONFIRMED)

    def services(r):
        s = [x for x in str(r.services).split("; ") if x and x != "AWS (service not specified)"] if isinstance(r.services, str) else []
        if "AWS credits / support" in r.classification:
            s = ["AWS credits / support"] + s
        if "AWS open data" in r.classification:
            s.append("AWS open data (Registry of Open Data)")
        return ", ".join(dict.fromkeys(s))

    def cost(r):
        # No placeholder: only a cost the paper itself states is reported (the sentence is the evidence);
        # otherwise the field stays empty, so the published fill rate is the real one.
        if re.match(CONFIRMED, r.classification) and "Cost" in str(r.details):
            return "Amount stated in the paper (see the sentence)"
        return ""

    def funders(r):
        f = [x for x in str(r.funders or "").split("; ") if x and x != "None"]
        if "credits" in r.classification:
            f.append("Amazon Web Services (credits)")
        return "; ".join(dict.fromkeys(f))

    authors = p.authors.fillna("").map(lambda a: "; ".join(a.split("; ")[:15]) + (" …" if len(a.split("; ")) > 15 else ""))
    k = pd.DataFrame({
        "DOI / link": p.doi.fillna("https://openalex.org/" + p.openalex_id),
        "Title": p.title,
        "Date": p.publication_date,
        "Classification": cats,
        "Confidence": p.confidence.where(p.method.notna(), ""),
        "Method": p.method.fillna(""),
        "AWS services": [services(r) if c else "" for r, c in zip(p.itertuples(), confirmed)],
        "Sentence describing the use (verbatim from the paper)": p.sentence.fillna(""),
        "First author": p.first_author, "First author affiliation": p.first_author_affiliation,
        "Last author": p.last_author, "Last author affiliation": p.last_author_affiliation,
        "Authors (up to 15)": authors,
        "Field of knowledge (OpenAlex)": p.field,
        "Funder (OpenAlex + AWS credits)": [funders(r) for r in p.itertuples()],
        "Estimated AWS cost": [cost(r) for r in p.itertuples()],
        "Found with": p.found_with.map(lambda v: "; ".join(FAMILY_TEXT.get(x, x) for x in v.split("; "))),
        "PDF": p.text_url.fillna(""),  # the open text actually read; empty if none was read
        "How AWS is cited (if only mentioned)": p.how_mentioned.fillna("") if "how_mentioned" in p else "",
        "First author country": p.first_author_country.map(country_name),
        "Last author country": p.last_author_country.map(country_name),
        "First author institution type": p.first_author_institution_type.map(inst_type),
        "Last author institution type": p.last_author_institution_type.map(inst_type),
        "Type of use (confirmed uses)": p.type_of_use.where(confirmed, "").fillna(""),
        "How the use is described (confirmed uses)": (p.how_described.where(confirmed, "").fillna("") if "how_described" in p else ""),
        "Details given in the sentence": p.details.where(confirmed, "").fillna(""),
        "Journal / venue": p.venue, "Venue type": p.venue_type.map(VENUE_TYPE).fillna(""),
        "Publisher": p.publisher, "Also on a preprint server": p.also_on_preprint_server.map({True: "yes"}).fillna(""),
        "Open-access status": p.oa_status,
        # required by the kit README on top of the 31 fields
        "year": p.year,
        "source": "OpenAlex (search, metadata)" + p.text_source.map(lambda s: f"; full text: {s}" if isinstance(s, str) else ""),
        "method_version": config.METHOD_VERSION,
        "date_read": p.date_read.fillna(""),
        # our extra fields (data/data_dictionary.md)
        "openalex_id": p.openalex_id, "publication_type": p.type, "language": p.language,
        "is_confirmed": confirmed, "is_used": cats.str.contains("Used AWS"), "is_open_data": cats.str.contains("open data"),
        "is_credits": is_c, "full_text_status": p.fetch_status, "full_text_source": p.text_source.fillna(""),
        "rules_class": p.rules_class.fillna(""), "ai_categories": p.ai_categories.fillna("") if "ai_categories" in p else "",
        "reason_letter_if_mention": p.reason_letter.fillna("") if "reason_letter" in p else "",
        "edge_rule": p.edge_rule.fillna("") if "edge_rule" in p else "",
        "evidence_mention_id": p.evidence_mention_id.fillna("") if "evidence_mention_id" in p else "",
        "evidence_section": p.evidence_section.fillna("") if "evidence_section" in p else "",
        "evidence_from_version": p.evidence_from_version.fillna("") if "evidence_from_version" in p else "",
        "other_versions": p.other_versions, "n_aws_mentions_body": p.n_aws_mentions_body.fillna(0).astype(int),
        "n_aws_mentions_refs": p.n_aws_mentions_refs.fillna(0).astype(int),
        "mturk_mentioned": p.mturk_mentioned.map({True: "yes"}).fillna(""),
        "amazon_research_award": p.amazon_research_award.map({True: "yes"}).fillna(""),
        "cloud_signal": p.cloud_signal.fillna(""), "cloud_keywords": p.cloud_keywords.fillna(""),
        "hpc_use": p.hpc_use.fillna(""), "compute_limit": p.compute_limit.fillna(""),
        "first_author_country_code": p.first_author_country, "last_author_country_code": p.last_author_country,
        "funder_ids": p.funder_ids, "pmcid": p.pmcid, "sample_weight": p.sample_weight.round(3),
        "date_metadata_retrieved": p.date_retrieved,
    })
    return k.sort_values(["year", "Date", "openalex_id"]).reset_index(drop=True)


def mentions_table(m: pd.DataFrame, c: pd.DataFrame, log: pd.DataFrame, papers: pd.DataFrame) -> pd.DataFrame:
    if m.empty:
        return m
    meta = c.set_index("openalex_id")
    L = log.set_index("openalex_id")
    primary = dict(zip(papers.openalex_id, papers.openalex_id))
    for pid, others in zip(papers.openalex_id, papers.other_versions):
        for o in filter(None, str(others).split("; ")):
            primary[o] = pid
    t = pd.DataFrame({
        "mention_id": m.mention_id, "openalex_id": m.openalex_id,
        "paper_id": m.openalex_id.map(primary),  # the row of data/papers.parquet this mention belongs to
        "DOI / link": m.openalex_id.map(meta.doi).fillna("https://openalex.org/" + m.openalex_id),
        "year": m.openalex_id.map(meta.year), "section": m.section,
        "matched_terms": m.matched_terms, "sentence": m.window,
        "kind": m.is_mturk.map({True: "Mechanical Turk", False: "AWS"}),
        "false_friend_hint": m.false_friend_hint, "char_pos": m.char_pos,
        "text_source": m.openalex_id.map(L.text_source), "text_url": m.openalex_id.map(L.text_url),
        "date_read": m.openalex_id.map(L.date_read).str[:10], "method_version": m.method_version,
        "produced_by": m.source_file,
    })
    return t.sort_values(["year", "openalex_id", "char_pos"]).reset_index(drop=True)


def main() -> None:
    log = load_logs()
    c = config.load_candidates(set(log.openalex_id))
    c["sample_weight"] = sample_weights(c)
    m0 = load_mentions(log, split=False)
    m = split_long(m0) if len(m0) else m0
    rules = load_parquets("*/rules.parquet", "rules_*.parquet")
    rd = load_readings(m)
    if len(rd) and len(m0):
        # cut again, keeping a piece around every evidence sentence, then point each reading to the piece that holds it
        base = rd.evidence_mention_id.fillna("").str.replace(r"\.\d+$", "", regex=True)
        W0 = dict(zip(m0.mention_id, m0.window))
        by_paper: dict = {}
        for mid, oid in zip(m0.mention_id, m0.openalex_id):
            by_paper.setdefault(oid, []).append(mid)
        def home(b: str, oid: str, snt: str) -> str:
            # the reader sometimes names a neighbouring passage: use the passage of the same paper that holds the sentence
            if b in W0 and locate(W0[b], snt):
                return b
            for mid in by_paper.get(oid, []):
                if locate(W0[mid], snt):
                    return mid
            return b
        base = pd.Series([home(b, o, snt) for b, o, snt in zip(base, rd.openalex_id, rd.evidence_sentence.fillna(""))], index=rd.index)
        keep: dict = {}
        for b, snt in zip(base, rd.evidence_sentence.fillna("")):
            keep.setdefault(b, []).append(snt)
        m = split_long(m0, keep)
        W = dict(zip(m.mention_id, m.window))
        pieces: dict = {}
        for mid in m.mention_id:
            pieces.setdefault(re.sub(r"\.\d+$", "", mid), []).append(mid)
        def remap(b: str, snt: str, cur: str) -> str:
            for mid in pieces.get(b, []):
                if locate(W[mid], snt):
                    return mid
            return cur
        rd["evidence_mention_id"] = [remap(b, snt, cur) for b, snt, cur in zip(base, rd.evidence_sentence.fillna(""), rd.evidence_mention_id)]
    an = analyse(c, log, m, rules, rd)
    papers, dups = dedupe(c, an)
    kit = to_kit(papers)
    # "yes" when the evidence sentence itself names AWS (or Mechanical Turk); "no" = indirect evidence: the AWS term is
    # elsewhere in the same passage (e.g. "c4.8xlarge instances", "eu-west-1"), reported in the quality report
    ev = kit["Sentence describing the use (verbatim from the paper)"].fillna("")
    kit["evidence_names_aws"] = (ev.str.contains(AWS_RE) | ev.str.contains(MTURK_RE)).map({True: "yes", False: "no"}).where(ev != "", "")
    mt = mentions_table(m, c, log, papers)

    kit.to_parquet(DATA / "papers.parquet", index=False, compression="zstd")
    if len(mt):
        mt.to_parquet(DATA / "mentions.parquet", index=False, compression="zstd")
    # CSV exports, one file per year: a single CSV would pass GitHub's 100 MB file limit.
    out = DATA / "csv"
    out.mkdir(exist_ok=True)
    for f in out.glob("*.csv"):
        f.unlink()
    for y, g in kit.groupby("year"):
        g.to_csv(out / f"papers_{y}.csv", index=False, encoding="utf-8-sig")
    mt = mt[mt.year.notna()].astype({"year": int}) if len(mt) else mt  # passages of works outside this build's candidates
    for y, g in (mt.groupby("year") if len(mt) else []):
        g.to_csv(out / f"mentions_{y}.csv", index=False, encoding="utf-8-sig")
    dups.to_csv(DATA / "duplicates.csv", index=False)

    # Traceability check: every counted paper must show a sentence, the link of the text read and a date.
    bad = kit[kit.is_confirmed & ((kit["Sentence describing the use (verbatim from the paper)"] == "")
                                  | (kit.full_text_source == "") | (kit.date_read == ""))]
    if len(bad):
        print(f"TRACEABILITY PROBLEM: {len(bad)} confirmed papers lack a sentence, a link or a date:",
              ", ".join(bad.openalex_id.head(20)))
    print(f"{len(c):,} candidate works -> {len(kit):,} papers ({len(dups):,} merged as other versions); "
          f"{len(mt):,} mentions")
    print(kit.Classification.value_counts().to_string())
    print(f"confirmed (AI-read): {int(kit.is_confirmed.sum()):,}")


if __name__ == "__main__":
    main()
