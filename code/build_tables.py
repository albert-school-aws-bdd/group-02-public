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

REASON_TEXT = {
    "P": "List of cloud providers", "R": "Technical reference or description of a service",
    "S": "Architecture example", "K": "Comparison or reference price", "F": "Future work or recommendation",
    "E": "AWS as a company, market or programme (incl. Mechanical Turk)", "D": "Dataset cited but not used",
    "X": "False positive (AWS means something else)", "N": "Only in references / no AWS mention left",
    "A": "AWS only as affiliation or staff thanked", "W": "Used by a cited work, not by the authors",
}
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

SERVICE_PATTERNS = [  # rules-only papers: services named in the body passages
    (r"\bEC2\b|Elastic Compute Cloud|[a-z]{1,4}\d[a-z]{0,4}\.\d{0,3}x?large", "Amazon EC2"),
    (r"\bS3\b|Simple Storage Service", "Amazon S3"), (r"SageMaker", "Amazon SageMaker"),
    (r"Bedrock", "Amazon Bedrock"), (r"\bNova\b", "Amazon Nova"), (r"Braket", "Amazon Braket"),
    (r"\bLambda\b", "AWS Lambda"), (r"AWS Batch", "AWS Batch"), (r"ParallelCluster", "AWS ParallelCluster"),
    (r"\bEMR\b|Elastic MapReduce", "Amazon EMR"), (r"Redshift", "Amazon Redshift"), (r"Athena", "Amazon Athena"),
    (r"\bGlue\b", "AWS Glue"), (r"DynamoDB", "Amazon DynamoDB"), (r"\bRDS\b", "Amazon RDS"),
    (r"Kinesis", "Amazon Kinesis"), (r"Rekognition", "Amazon Rekognition"), (r"Comprehend", "Amazon Comprehend"),
    (r"Transcribe", "Amazon Transcribe"), (r"Textract", "Amazon Textract"), (r"Polly", "Amazon Polly"),
    (r"\bLex\b", "Amazon Lex"), (r"\bIoT Core\b|AWS IoT", "AWS IoT"), (r"\bECS\b|Fargate", "Amazon ECS / Fargate"),
    (r"\bEKS\b", "Amazon EKS"), (r"CloudWatch", "Amazon CloudWatch"), (r"Glacier", "Amazon S3 Glacier"),
    (r"Trainium|Inferentia", "AWS Trainium / Inferentia"), (r"HealthOmics", "AWS HealthOmics"),
    (r"Ground Station", "AWS Ground Station"), (r"Elastic Beanstalk", "AWS Elastic Beanstalk"),
    (r"API Gateway", "Amazon API Gateway"), (r"\bEBS\b|Elastic Block Store", "Amazon EBS"),
]
TYPE_RULES = [  # kit doc 03: "Type of use" chosen by rules in this order
    ("Quantum computing (Braket)", r"Braket"),
    ("Language models through an API (Bedrock, Nova)", r"Bedrock|\bNova\b|\bTitan\b"),
    ("Machine-learning training or inference (SageMaker, GPUs, Trainium)",
     r"SageMaker|Trainium|Inferentia|\bGPUs?\b|\b[pg]\d[a-z]?\.\d{0,3}x?large"),
    ("Benchmarks and experiments on EC2 machines", r"\bEC2\b|instances?\b|[a-z]{1,4}\d[a-z]{0,4}\.\d{0,3}x?large"),
    ("Deploying an application (serverless, containers, databases, AI APIs)",
     r"\bLambda\b|\bECS\b|\bEKS\b|Fargate|DynamoDB|\bRDS\b|API Gateway|Beanstalk|Rekognition|Comprehend|Transcribe|Textract|Polly|\bLex\b|IoT"),
    ("Storing and processing data (S3, Glue, Athena…)", r"\bS3\b|Glue|Athena|Redshift|\bEMR\b|Kinesis|Glacier|Batch"),
    ("Monitoring and security", r"CloudWatch|CloudTrail|GuardDuty|\bIAM\b|\bKMS\b"),
]
DETAIL_RULES = [
    ("Machine / instance type", r"\b[a-z]{1,4}\d[a-z]{0,4}\.(?:\d{0,3}x?large|medium|small|micro|nano|metal)\b"),
    ("AWS region", r"\b(?:us|eu|ap|ca|sa|me|af|il|mx)-(?:east|west|north|south|central|northeast|southeast|northwest|southwest)-\d\b"),
    ("Model name", r"\b(?:Claude|Titan|Nova|Llama|Mistral|Jurassic|Command|Cohere)\b"),
    ("Cost", r"(?:US)?\$\s?\d|\bUSD\s?\d|\d\s?(?:USD|dollars)\b"),
]
USE_CUE = re.compile(r"\b(?:we|our)\b|\b(?:used|using|ran|run|deployed|hosted|trained|stored|credits?|thank|supported)\b", re.I)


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


def sentences(text: str) -> list[str]:
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+(?=[A-Z(\[])", text) if s.strip()]


def key_sentence(windows: list[str]) -> str:
    """Rules-only papers: the sentence that names AWS, preferring one that reads like a use."""
    cands = [s for w in windows for s in sentences(w) if AWS_RE.search(s)]
    if not cands:
        return ""
    best = next((s for s in cands if USE_CUE.search(s)), cands[0])
    return best[:SENTENCE_MAX]


def services_from(text: str) -> list[str]:
    return [name for pat, name in SERVICE_PATTERNS if re.search(pat, text)]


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

def load_logs() -> pd.DataFrame:
    files = sorted((DATA / "shared").glob("*/fetch_log.jsonl")) + sorted((DATA / "interim").glob("fetch_log*.jsonl"))
    rows = [json.loads(x) for f in files for x in f.open(encoding="utf-8") if x.strip()]
    log = pd.DataFrame(rows)
    if log.empty:
        return pd.DataFrame(columns=["openalex_id", "status", "text_source", "text_url", "date_read"])
    log = log.sort_values("date_read", kind="stable")
    # A real outcome always beats "waiting for arXiv"; otherwise the latest reading wins.
    real = log[log.status != "pending_arxiv"].drop_duplicates("openalex_id", keep="last")
    pend = log[~log.openalex_id.isin(real.openalex_id)].drop_duplicates("openalex_id", keep="last")
    return pd.concat([real, pend], ignore_index=True)


def load_parquets(pattern_shared: str, pattern_interim: str) -> pd.DataFrame:
    files = sorted((DATA / "shared").glob(pattern_shared)) + sorted((DATA / "interim").glob(pattern_interim))
    files = [f for f in files if "candidates_sample" not in f.name]  # test-run files: not part of the inventory
    parts = [pd.read_parquet(f).assign(source_file=str(f.relative_to(config.ROOT))) for f in files]
    return pd.concat(parts, ignore_index=True) if parts else pd.DataFrame()


def split_long(m: pd.DataFrame) -> pd.DataFrame:
    """Cut passages longer than MAX_WINDOW around their hits, so every passage stays readable.
    Each piece keeps a verbatim slice of the original passage (mention_id gets a .k suffix)."""
    out = []
    for r in m.itertuples(index=False):
        d = r._asdict()
        w = d["window"]
        if len(w) <= MAX_WINDOW:
            out.append(d)
            continue
        rx = MTURK_RE if d["is_mturk"] else AWS_RE
        spans = []
        for h in rx.finditer(w):
            s, e = max(0, h.start() - HALF), min(len(w), h.end() + HALF)
            if spans and s <= spans[-1][1] and e - spans[-1][0] <= MAX_WINDOW:
                spans[-1][1] = e
            else:
                spans.append([s, e])
        if not spans:  # cannot happen in practice; keep the start of the passage
            spans = [[0, MAX_WINDOW]]
        for k, (s, e) in enumerate(spans):
            piece = w[s:e]
            terms = "; ".join(dict.fromkeys(x.group(0) for x in rx.finditer(piece)))
            out.append({**d, "mention_id": f"{d['mention_id']}.{k}", "window": piece,
                        "char_pos": d["char_pos"] + s, "matched_terms": terms or d["matched_terms"]})
    return pd.DataFrame(out)


def load_mentions() -> pd.DataFrame:
    m = load_parquets("*/mentions.parquet", "mentions_*.parquet")
    if m.empty:
        return m
    # The same work can appear in two computers' outputs (e.g. arXiv texts): keep one copy.
    m = m.drop_duplicates("mention_id", keep="last")
    return split_long(m)


def load_readings() -> pd.DataFrame:
    files = [f for f in sorted((DATA / "reading").glob("readings_*.parquet")) if "candidates_sample" not in f.name]
    if not files:
        return pd.DataFrame()
    r = pd.concat([pd.read_parquet(f) for f in files], ignore_index=True)
    return r.sort_values("date_read", kind="stable").drop_duplicates("openalex_id", keep="last")


def sample_weights(c: pd.DataFrame) -> pd.Series:
    """Works found ONLY by a sampled query family stand for population / sample works of their year."""
    h = pd.read_csv(DATA / "sizing" / "harvest_log.csv")
    h = h[h["query"].isin(SAMPLED) & h["sample"].notna()].drop_duplicates(["query", "year"], keep="last")
    w = {(q, y): p / s for q, y, p, s in zip(h["query"], h.year, h.population, h["sample"]) if s}
    fams = c.found_with.str.split("; ")

    def weight(f, y):
        if any(x not in SAMPLED for x in f):
            return 1.0
        return min(w.get((x, y), 1.0) for x in f)
    return pd.Series([weight(f, y) for f, y in zip(fams, c.year)], index=c.index)


# ------------------------------------------------------------------ assembling

def analyse(c: pd.DataFrame, log: pd.DataFrame, m: pd.DataFrame, rules: pd.DataFrame, rd: pd.DataFrame) -> pd.DataFrame:
    L = log.set_index("openalex_id")
    R = rules.drop_duplicates("openalex_id", keep="last").set_index("openalex_id") if len(rules) else pd.DataFrame()
    D = rd.set_index("openalex_id") if len(rd) else pd.DataFrame()
    aws = m[~m.is_mturk] if len(m) else m
    body_w = aws[(aws.section != "references") & ~aws.false_friend_hint].groupby("openalex_id").window.apply(list) if len(m) else {}
    mid_sec = dict(zip(m.mention_id, m.section)) if len(m) else {}
    mturk_ids = set(m.loc[m.is_mturk, "openalex_id"]) if len(m) else set()

    rows = []
    for oid in c.openalex_id:
        st = L.loc[oid] if oid in L.index else None
        status = st["status"] if st is not None else None
        a = {"openalex_id": oid, "fetch_status": status or "not_yet_fetched",
             "text_source": st["text_source"] if st is not None else None,
             "text_url": st["text_url"] if st is not None else None,
             "date_read": (st["date_read"] or "")[:10] if st is not None and isinstance(st["date_read"], str) else None,
             "mturk_mentioned": oid in mturk_ids}
        rr = R.loc[oid] if len(R) and oid in R.index else None
        if rr is not None:
            a.update(rules_class=rr.rules_class, n_aws_mentions_body=int(rr.n_aws_windows_body),
                     n_aws_mentions_refs=int(rr.n_aws_windows_refs),
                     cloud_signal="yes" if rr.cloud_keywords else "", cloud_keywords=rr.cloud_keywords,
                     hpc_use="yes" if rr.hpc_use else "", compute_limit="yes" if rr.compute_limit else "")
        ev = D.loc[oid] if len(D) and oid in D.index else None
        wins = body_w.get(oid, []) if len(m) else []

        if ev is not None:  # AI reading overrides the rules (as in the pilot)
            cats = set(str(ev.categories).split(",")) - {""}
            text = f"{ev.evidence_sentence} {ev.services}"
            confirmed = cats & set("UDC")
            a.update(method="Read by AI", confidence=ev.confidence, ai_categories=ev.categories,
                     evidence_mention_id=ev.evidence_mention_id, evidence_section=mid_sec.get(ev.evidence_mention_id),
                     sentence=str(ev.evidence_sentence or "")[:SENTENCE_MAX], edge_rule=ev.get("edge_rule"),
                     reading_method_version=ev.method_version, reader_model=ev.reader_model,
                     date_ai_read=ev.date_read, mturk_used="yes" if ev.get("mturk") else "")
            if ev.get("hpc"):
                a["hpc_use"] = "yes"
            if ev.get("limit"):
                a["compute_limit"] = "yes"
            if confirmed:
                svc = [s.strip() for s in re.split(r"[;,]", str(ev.services or "")) if s.strip()]
                a.update(classification=classification(confirmed), services="; ".join(svc),
                         type_of_use=ev.type_of_use or type_of_use(confirmed, text),
                         how_described=ev.how_cited or "", details=details_from(f"{ev.evidence_sentence} {ev.details}"),
                         instance_details=ev.details)
            else:
                a.update(classification=ONLY_REFS if ev.reason_if_m == "N" and rr is not None and rr.rules_class == "not_in_body"
                         else NOT_COUNTED, how_mentioned=REASON_TEXT.get(ev.reason_if_m, ""), reason_letter=ev.reason_if_m)
        elif rr is not None:
            if rr.rules_class == "no_aws_hit":
                a["classification"] = NA_NO_TERM
            elif rr.rules_class == "not_in_body":
                a["classification"] = ONLY_REFS
            else:
                cats = set(str(rr.rules_class).split(",")) & set("UDC")
                text = " ".join(wins)
                a.update(method="Automatic rules", confidence=rr.rules_confidence, sentence=key_sentence(wins))
                if cats:
                    a.update(classification=classification(cats), services="; ".join(services_from(text)),
                             type_of_use=type_of_use(cats, text), details=details_from(a["sentence"]))
                else:
                    a["classification"] = NOT_COUNTED
        else:
            a["classification"] = {"ok": NA_NOT_PROCESSED, "text_without_aws": NA_NO_TERM,
                                   "no_open_fulltext": NA_NO_OA, "download_failed": NA_DOWNLOAD,
                                   "error": NA_DOWNLOAD}.get(status, NA_PENDING)
        rows.append(a)
    return pd.DataFrame(rows)


def dedupe(c: pd.DataFrame, an: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Merge versions of the same paper (same DOI, or same long title + first-author surname).
    The published version keeps the row; the best analysis among the versions is used."""
    df = c.merge(an, on="openalex_id")
    parent = {o: o for o in df.openalex_id}

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def link(ids, why, reasons):
        ids = list(ids)
        for o in ids[1:]:
            ra, rb = find(ids[0]), find(o)
            if ra != rb:
                parent[rb] = ra
            reasons[o] = reasons.get(o, why)

    reasons = {}
    doi = df.doi.str.lower().str.replace("https://doi.org/", "", regex=False)
    for _, g in df[doi.notna()].groupby(doi[doi.notna()]):
        if len(g) > 1:
            link(g.openalex_id, "same DOI", reasons)
    key = df.title.map(norm_title) + "|" + df.first_author.map(surname)
    long_title = df.title.map(norm_title).str.len() >= 30
    for _, g in df[long_title].groupby(key[long_title]):
        if len(g) > 1:
            link(g.openalex_id, "same title and first author", reasons)
    df["group"] = df.openalex_id.map(find)

    type_rank = {"article": 0, "conference-paper": 1, "dissertation": 2, "preprint": 3}
    cls_rank = df.classification.map(lambda v: 0 if re.match(CONFIRMED, str(v)) else 1 if v == NOT_COUNTED
                                     else 2 if v == ONLY_REFS else 3 if v == NA_NO_TERM else 4)
    df["_t"], df["_c"] = df.type.map(type_rank).fillna(4), cls_rank
    primary = df.sort_values(["_t", "publication_date"]).drop_duplicates("group").set_index("group").openalex_id
    best = df.sort_values(["_c", "_t"]).drop_duplicates("group").set_index("group").openalex_id
    analysis_cols = [col for col in an.columns if col != "openalex_id"]
    A = df.set_index("openalex_id")
    papers = A.loc[primary.values].reset_index()
    papers["group"] = primary.index
    papers["other_versions"] = ""
    papers["evidence_from_version"] = ""
    multi = df[df.group.duplicated(keep=False)].groupby("group")
    pos = {g: i for i, g in enumerate(papers.group)}
    for g, members in multi:  # only groups with several versions (a few hundred)
        i, pid, bid = pos[g], primary[g], best[g]
        if bid != pid:  # another version of the same paper was read: use its evidence
            for k in analysis_cols:
                papers.at[i, k] = A.at[bid, k]
            papers.at[i, "evidence_from_version"] = bid
        papers.at[i, "other_versions"] = "; ".join(o for o in members.openalex_id if o != pid)
        papers.at[i, "also_on_preprint_server"] = bool(papers.at[i, "also_on_preprint_server"]) or (
            (members.type == "preprint").any() and papers.at[i, "type"] != "preprint")
        papers.at[i, "found_with"] = "; ".join(dict.fromkeys(f for v in members.found_with for f in v.split("; ")))
        papers.at[i, "sample_weight"] = members.sample_weight.min()
    dups = df[df.openalex_id != df.group.map(primary)][["openalex_id", "doi", "title", "year", "type"]].copy()
    dups["duplicate_of"] = df.loc[dups.index, "group"].map(primary)
    dups["match"] = dups.openalex_id.map(reasons).fillna("same group")
    return papers, dups


def to_kit(p: pd.DataFrame) -> pd.DataFrame:
    """The 31 fields of kit doc 03, in order, then the required extra fields, then our extra fields."""
    cats = p.classification.fillna("")
    is_c = cats.str.contains("credits")
    confirmed = cats.str.match(CONFIRMED)

    def services(r):
        s = [x for x in str(r.services).split("; ") if x] if isinstance(r.services, str) else []
        if "AWS credits / support" in r.classification:
            s = ["AWS credits / support"] + s
        if "AWS open data" in r.classification:
            s.append("AWS open data (Registry of Open Data)")
        if "Used AWS" in r.classification and not [x for x in s if x not in ("AWS credits / support", "AWS open data (Registry of Open Data)")]:
            s.append("AWS (service not specified)")
        return ", ".join(dict.fromkeys(s))

    def cost(r):
        if not re.match(CONFIRMED, r.classification) or r.classification == "AWS credits / support":
            return "Not applicable"
        if "Machine / instance type" in str(r.details):
            return "Partial: machine type given, hours and volume missing. Estimate not calculated"
        return "Cannot be estimated from the paper's data"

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
        "PDF": p.text_url.fillna(p.pdf_urls.map(lambda v: (json.loads(v) or [""])[0] if isinstance(v, str) else "")),
        "How AWS is cited (if only mentioned)": p.how_mentioned.fillna("") if "how_mentioned" in p else "",
        "First author country": p.first_author_country.map(country_name),
        "Last author country": p.last_author_country.map(country_name),
        "First author institution type": p.first_author_institution_type.map(inst_type),
        "Last author institution type": p.last_author_institution_type.map(inst_type),
        "Type of use (confirmed uses)": p.type_of_use.where(confirmed, "").fillna(""),
        "How the use is described (confirmed uses)": (p.how_described.where(confirmed, "").fillna("") if "how_described" in p else ""),
        "Details given in the sentence": p.details.where(confirmed, "").fillna(""),
        "Journal / venue": p.venue, "Venue type": p.venue_type.map(VENUE_TYPE).fillna("Unknown"),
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
    c = pd.read_parquet(DATA / "candidates" / "candidates_2016_2026.parquet")
    c["sample_weight"] = sample_weights(c)
    log = load_logs()
    m = load_mentions()
    rules = load_parquets("*/rules.parquet", "rules_*.parquet")
    rd = load_readings()
    an = analyse(c, log, m, rules, rd)
    papers, dups = dedupe(c, an)
    kit = to_kit(papers)
    mt = mentions_table(m, c, log, papers)

    kit.to_parquet(DATA / "papers.parquet", index=False)
    if len(mt):
        mt.to_parquet(DATA / "mentions.parquet", index=False)
    # CSV exports, one file per year: a single CSV would pass GitHub's 100 MB file limit.
    out = DATA / "csv"
    out.mkdir(exist_ok=True)
    for f in out.glob("*.csv"):
        f.unlink()
    for y, g in kit.groupby("year"):
        g.to_csv(out / f"papers_{y}.csv", index=False, encoding="utf-8-sig")
    for y, g in (mt.groupby("year") if len(mt) else []):
        g.to_csv(out / f"mentions_{y}.csv", index=False, encoding="utf-8-sig")
    dups.to_csv(DATA / "duplicates.csv", index=False)

    print(f"{len(c):,} candidate works -> {len(kit):,} papers ({len(dups):,} merged as other versions); "
          f"{len(mt):,} mentions")
    print(kit.Classification.value_counts().to_string())
    print(f"confirmed: {int(kit.is_confirmed.sum()):,}  (by AI: {int((kit.is_confirmed & (kit.Method == 'Read by AI')).sum()):,}, "
          f"by rules only: {int((kit.is_confirmed & (kit.Method == 'Automatic rules')).sum()):,})")


if __name__ == "__main__":
    main()
