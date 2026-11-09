"""Step 3: cut out the passages that mention AWS, and pre-classify them with rules.

For each work with a full text, every AWS hit gets a window of 350 characters
on each side (hits closer than 250 characters are merged). Each window is
tagged with its section (body / acknowledgements / references / references_uncertain /
after_references), the term that
matched, and a false-friend hint. Mechanical Turk hits go to their own rows
(is_mturk = True) and never count as AWS. Generic cloud / HPC / compute-limit
keywords (the "second signal") are flagged per work, separately.

The rules are only a pre-filter: every body window is later read by the AI
reader (step 4), whatever the rules say.

Usage:
    python code/extract_mentions.py --input data/interim/candidates_sample.parquet
Outputs:
    data/interim/mentions_<stem>.parquet   one row per window (the MENTION table)
    data/interim/rules_<stem>.parquet      one row per work (rules pre-class + signals)
"""

import argparse
import gzip
import json
import re

import pandas as pd

import config

TEXT_DIR = config.DATA / "raw" / "text"
WINDOW, MERGE = 350, 700  # merge hits whose windows would overlap

SERVICES = (
    r"EC2|S3 bucket|Simple Storage Service|Elastic Compute Cloud|SageMaker|Bedrock|Braket|Fargate|"
    r"Trainium|Inferentia|Lambda|Redshift|Athena|EMR|Elastic MapReduce|DynamoDB|Kinesis|Rekognition|"
    r"Comprehend|Textract|Transcribe|Polly|Translate|Lex|QuickSight|Glue|Batch|ParallelCluster|"
    r"Greengrass|IoT Core|CloudFront|RDS|Aurora|SQS|SNS|Step Functions|Lightsail|Elastic Beanstalk|"
    r"OpenSearch|Elasticsearch Service|HealthOmics|Nova|Titan|ECS|EKS|Cognito|API Gateway|"
    r"Machine Learning|S3|EBS|EFS|Glacier|S3 Glacier|CloudWatch|CloudFormation|Elastic Inference|"
    r"Machine Image|Educate|Ground Station|Elastic Block Store|Elastic File System|Cloud9|"
    r"WorkSpaces|AppStream|Mechanical\b(?! Turk)|Snowball|Outposts"
)  # Mechanical Turk is deliberately NOT here: it never counts as AWS (own MTURK_RE rows)
AWS_RE = re.compile(
    # "AWS" must be upper case ("AWs" = anomalous waves, "fl aws" = split "flaws"); lower case
    # only inside aws.amazon.com URLs. Service and company names are matched case-insensitively.
    r"(?i:Amazon Web Services)|\bAWS\b|(?i:\baws\.amazon\.com)|(?i:\bAmazon (?:" + SERVICES + r"))\b|"
    r"\bAWS (?:" + SERVICES + r")\b|(?i:\bAmazon cloud\b)|"
    r"\bEC2\b|\bSageMaker\b|Registry of Open Data|opendata\.aws|\bs3://[\w.\-/]+|"
    r"\b(?i:[a-z]{1,4}\d[a-z]{0,4}(?:-flex)?\.(?:\d{0,3}x?large|metal|medium|small|micro|nano))\b|"
    r"Open Data Sponsorship|Amazon Research Award",
)
# Phrases may be split by a line break in PDF text: every literal space matches any whitespace.
AWS_RE = re.compile(AWS_RE.pattern.replace(" ", r"\s+"))
MTURK_RE = re.compile(r"Mechanical Turk|\bMTurk\b", re.I)
# Checked only within FF_RADIUS characters of the AWS hit (a whole window is too wide:
# it once hid a real c5.18xlarge instance).
FF_RADIUS = 60
FALSE_FRIEND_RE = re.compile(
    r"weather station|weather system|American Welding Society|AWS\s?[A-D]\s?\d|welding|"
    r"alcohol withdrawal|acute withdrawal|wind speed|meteorolog|who stutter|FluencyBank|"
    r"Attitudes Toward Women|available water|water storage|AWS \(%\)|Eurocode|EN 1992|"
    r"AWS Ocean|Ocean Energy|Software Campus|\b[A-Z][a-z]+,? AWS[,;.]|"
    r"Amazon (?:rainforest|basin|river|forest)",
    re.I,
)
REF_HEAD = re.compile(r"^\W*(?:\d+\.?\s*)?(References|Bibliography|Literature Cited|Works Cited)\W*$",
                      re.I | re.M)
# A heading after the reference list ends it (appendices, late acknowledgements, funding).
AFTER_REF_HEAD = re.compile(r"^\W*(?:[A-Z\d]+\.?\s*)?(Appendix|Appendices|Supplementary|Supporting Information|"
                            r"Acknowledge?ments?|Funding|Data availability|Code availability)\b", re.I | re.M)
BIB_CUES = re.compile(r"\[\d+\]|et al\.|doi\.org|doi:|\(\d{4}\)|\b(?:19|20)\d{2}[a-z]?\.|pp\. ?\d|vol\. ?\d", re.I)
NEXT_AFTER_ACK = re.compile(r"^\W*(?:Appendix|Appendices|Supplementary|Supporting Information|"
                            r"[A-H](?:\.\d+)?\.?\s+[A-Z]|\d+(?:\.\d+)*\.?\s+[A-Z]|"
                            r"Author contributions|Data availability|Code availability|Conflicts? of interest)",
                            re.M)
ACK_HEAD = re.compile(r"^\W*(?:\d+\.?\s*)?(Acknowledge?ments?|Funding|Financial support)\b",
                      re.I | re.M)

# Rule patterns (pre-filter only).
CREDITS = re.compile(r"AWS Cloud Credits|credits? (?:from|by|provided by) (?:Amazon|AWS)|"
                     r"(?:thank|grateful|acknowledge)\w*[^.]{0,120}(?:Amazon Web Services|AWS)|"
                     r"(?:supported|funded|sponsored) by[^.]{0,80}(?:Amazon Web Services|AWS)|"
                     r"Amazon Research Award", re.I)
OPEN_DATA = re.compile(r"Registry of Open Data|AWS Open Data|opendata\.aws|Open Data Sponsorship|s3://", re.I)
USE = re.compile(r"\b(?:we|our|was|were|is|are)\b[^.]{0,80}\b(?:ran|run|running|deployed|hosted|"
                 r"trained|executed|stored|implemented|used|using|performed|conducted|launched|"
                 r"accessed|downloaded|retrieved)\b|\b[a-z]\d[a-z]{0,3}\.\d{0,2}x?large\b", re.I)
MENTION = re.compile(r"such as|e\.g\.|for example|providers?|vendors?|Azure|Google Cloud|GCP|"
                     r"future work|could be|may be|survey|review", re.I)

CLOUD_RE = re.compile(r"cloud computing|cloud infrastructure|scalable computing|elastic computing|"
                      r"distributed computing|on-demand computing|virtual machines?|Kubernetes|"
                      r"big data processing|data-intensive computing", re.I)
HPC_RE = re.compile(r"\bHPC\b|high[- ]performance computing|supercomputer|compute cluster|GPU cluster|"
                    r"\bSlurm\b|(?<!Max Planck )(?<!Planck )\bMPI\b(?! (?:for|für)\b)|"
                    r"national (?:computing|supercomputing) cent", re.I)
LIMIT_RE = re.compile(r"computational bottleneck|limited computational resources|compute[- ]limited|"
                      r"resource constraints|could not scale|insufficient (?:memory|GPU)|"
                      r"prohibitive (?:runtime|computational)|due to (?:limited )?computational", re.I)


def normalise(text: str) -> str:
    """Undo PDF line-break hyphenation ("Ama-\nzon") and collapse line breaks inside sentences."""
    def join(m):
        left = m.group(1)
        keep = left.isupper() or any(ch.isdigit() for ch in left)  # AWS-based, EC2-hosted, S3-compatible
        return f"{left}-{m.group(2)}" if keep else f"{left}{m.group(2)}"
    return re.sub(r"(\w+)-[ \t]*\n\s*(\w)", join, text)


def is_heading_line(text: str, pos: int) -> bool:
    """A real heading: a short line with no year, DOI or citation punctuation."""
    end = text.find("\n", pos)
    line = text[pos:end if end != -1 else len(text)].strip()
    return len(line) <= 60 and not re.search(r"(?:19|20)\d{2}|doi|et al|\[\d+\]|https?://", line, re.I)


def section_zones(text: str) -> list[tuple[int, int, str]]:
    """Return (start, end, section) zones: body, acknowledgements, references, after_references."""
    n = len(text)
    refs = [m.start() for m in REF_HEAD.finditer(text)]
    ref_start = refs[-1] if refs and refs[-1] > n * 0.4 else n
    ref_end = n
    if ref_start < n:
        after = [m.start() for m in AFTER_REF_HEAD.finditer(text, ref_start + 20)
                 if is_heading_line(text, m.start())]
        ref_end = after[0] if after else n
    acks = [m.start() for m in ACK_HEAD.finditer(text) if m.start() < ref_start]
    ack_start = acks[-1] if acks and acks[-1] > n * 0.3 else ref_start
    # An appendix placed between the acknowledgements and the references is body text.
    ack_end = ref_start
    if ack_start < ref_start:
        nxt = [m.start() for m in NEXT_AFTER_ACK.finditer(text, ack_start + 20, ref_start)
               if is_heading_line(text, m.start())]
        ack_end = nxt[0] if nxt else ref_start
    zones = [(0, ack_start, "body"), (ack_start, ack_end, "acknowledgements"), (ack_end, ref_start, "body"),
             (ref_start, ref_end, "references"), (ref_end, n, "after_references")]
    return [z for z in zones if z[1] > z[0]]


def section_of(pos: int, zones, text: str, hit_start: int, hit_end: int) -> str:
    sec = next((z[2] for z in zones if z[0] <= pos < z[1]), "body")
    if sec == "references":  # a caption or footnote inside the reference zone has no bibliographic cues
        local = text[max(0, hit_start - 150):hit_end + 150]
        if len(BIB_CUES.findall(local)) < 2:
            sec = "references_uncertain"
    return sec


def windows(text: str, regex: re.Pattern) -> list[tuple[int, int, list[str], list[tuple[int, int]]]]:
    spans = []
    for m in regex.finditer(text):
        if spans and m.start() - spans[-1][1] < MERGE:
            spans[-1][1] = m.end()
            spans[-1][2].append(m.group(0))
            spans[-1][3].append((m.start(), m.end()))
        else:
            spans.append([m.start(), m.end(), [m.group(0)], [(m.start(), m.end())]])
    return [(max(0, s - WINDOW), min(len(text), e + WINDOW), terms, hits) for s, e, terms, hits in spans]


def near_false_friend(text: str, hits: list[tuple[int, int]]) -> bool:
    """True only if EVERY hit of the window sits next to a false-friend cue."""
    return all(FALSE_FRIEND_RE.search(text[max(0, a - FF_RADIUS):b + FF_RADIUS]) for a, b in hits)


def rules_class(body_text: str) -> tuple[str, str]:
    cats = []
    if CREDITS.search(body_text):
        cats.append("C")
    if OPEN_DATA.search(body_text):
        cats.append("D")
    if USE.search(body_text) and not (MENTION.search(body_text) and not re.search(r"\bwe\b", body_text, re.I)):
        cats.append("U")
    conf = "High" if len(cats) and USE.search(body_text) else "Medium" if cats else "Low"
    return (",".join(cats) or "M"), conf


def process(oid: str) -> tuple[list[dict], dict]:
    with gzip.open(TEXT_DIR / f"{oid}.txt.gz", "rt", encoding="utf-8") as f:
        text = normalise(f.read())
    zones = section_zones(text)
    rows = []
    for kind, regex in (("aws", AWS_RE), ("mturk", MTURK_RE)):
        for i, (s, e, terms, hits) in enumerate(windows(text, regex)):
            sec = section_of(hits[0][0], zones, text, hits[0][0], hits[-1][1])
            rows.append({
                "openalex_id": oid,
                "mention_id": f"{oid}-{kind}-{i}",
                "section": sec,
                "char_pos": s,
                "matched_terms": "; ".join(dict.fromkeys(terms)),
                "window": re.sub(r"\s+", " ", text[s:e]).strip(),
                "false_friend_hint": near_false_friend(text, hits) if kind == "aws" else False,
                "is_mturk": kind == "mturk",
            })
    aws_rows = [r for r in rows if not r["is_mturk"]]
    readable = [r for r in aws_rows if r["section"] != "references"]
    body = " ".join(r["window"] for r in readable if not r["false_friend_hint"])
    cls, conf = rules_class(body) if body else ("not_in_body" if aws_rows else "no_aws_hit", None)
    main_text = text[:next((z[0] for z in zones if z[2] == "references"), len(text))]
    summary = {
        "openalex_id": oid,
        "n_aws_windows_body": len(readable),
        "n_aws_windows_refs": len(aws_rows) - len(readable),
        "n_false_friend_windows": sum(r["false_friend_hint"] for r in aws_rows),
        "n_mturk_windows": sum(r["is_mturk"] for r in rows),
        "rules_class": cls,
        "rules_confidence": conf,
        "cloud_keywords": "; ".join(sorted({m.lower() for m in CLOUD_RE.findall(main_text)})),
        "hpc_use": bool(HPC_RE.search(main_text)),
        "compute_limit": bool(LIMIT_RE.search(main_text)),
    }
    return rows, summary


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", required=True)
    p.add_argument("--tag", help="output name (default: the input file stem), e.g. slice3of6")
    p.add_argument("--logs", default="fetch_log*.jsonl",
                   help="which logs in data/interim to use (e.g. fetch_log_core.jsonl for the CORE pass only)")
    a = p.parse_args()
    stem = a.tag or a.input.rsplit("/", 1)[-1].replace(".parquet", "")
    # Source of truth: the append-only fetch logs (latest entry per work), restricted to this input.
    ids = set(pd.read_parquet(a.input).openalex_id)
    logs = [json.loads(x) for f in sorted((config.DATA / "interim").glob(a.logs))
            for x in f.open(encoding="utf-8") if x.strip()]
    status = pd.DataFrame(logs)
    status = status[status.status != "pending_arxiv"].drop_duplicates("openalex_id", keep="last")
    status = status[status.openalex_id.isin(ids)]
    ok = status.loc[status.status.isin(["ok", "text_without_aws"]), "openalex_id"]
    ok = [o for o in ok if (TEXT_DIR / f"{o}.txt.gz").exists()]  # texts present on THIS computer

    mentions, summaries = [], []
    for oid in ok:
        rows, summary = process(oid)
        mentions += rows
        summaries.append(summary)
    m, s = pd.DataFrame(mentions), pd.DataFrame(summaries)
    m["method_version"] = s["method_version"] = config.METHOD_VERSION
    (config.DATA / "interim").mkdir(parents=True, exist_ok=True)
    m.to_parquet(config.DATA / "interim" / f"mentions_{stem}.parquet", index=False)
    s.to_parquet(config.DATA / "interim" / f"rules_{stem}.parquet", index=False)
    print(f"{len(s)} works read, {len(m)} windows")
    print(s.rules_class.value_counts().to_string())


if __name__ == "__main__":
    main()
