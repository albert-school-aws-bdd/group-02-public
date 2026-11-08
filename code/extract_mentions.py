"""Step 3: cut out the passages that mention AWS, and pre-classify them with rules.

For each work with a full text, every AWS hit gets a window of 350 characters
on each side (hits closer than 250 characters are merged). Each window is
tagged with its section (body / acknowledgements / references), the term that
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
import re

import pandas as pd

import config

TEXT_DIR = config.DATA / "raw" / "text"
WINDOW, MERGE = 350, 250

SERVICES = (
    r"EC2|S3 bucket|Simple Storage Service|Elastic Compute Cloud|SageMaker|Bedrock|Braket|Fargate|"
    r"Trainium|Inferentia|Lambda|Redshift|Athena|EMR|Elastic MapReduce|DynamoDB|Kinesis|Rekognition|"
    r"Comprehend|Textract|Transcribe|Polly|Translate|Lex|QuickSight|Glue|Batch|ParallelCluster|"
    r"Greengrass|IoT Core|CloudFront|RDS|Aurora|SQS|SNS|Step Functions|Lightsail|Elastic Beanstalk|"
    r"OpenSearch|Elasticsearch Service|HealthOmics|Nova|Titan|ECS|EKS|Cognito|API Gateway|"
    r"Machine Learning|Mechanical Turk"
)
AWS_RE = re.compile(
    r"Amazon Web Services|\bAWS\b|\bAmazon (?:" + SERVICES + r")\b|\bAWS (?:" + SERVICES + r")\b|"
    r"\bEC2\b|\bSageMaker\b|Registry of Open Data|opendata\.aws|\bs3://[\w.\-/]+|"
    r"\b[a-z]\d[a-z]{0,3}\.(?:\d{0,2}x?large|metal|medium|small|micro|nano)\b|"
    r"Open Data Sponsorship|Amazon Research Award",
)
MTURK_RE = re.compile(r"Mechanical Turk|\bMTurk\b", re.I)
FALSE_FRIEND_RE = re.compile(
    r"weather station|American Welding Society|AWS\s?[A-D]\d|welding|alcohol withdrawal|"
    r"acute withdrawal|wind speed|meteorolog|Amazon (?:rainforest|basin|river|forest)",
    re.I,
)
REF_HEAD = re.compile(r"^\W*(?:\d+\.?\s*)?(References|Bibliography|Literature Cited|Works Cited)\W*$",
                      re.I | re.M)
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
                    r"\bSlurm\b|\bMPI\b|national (?:computing|supercomputing) cent", re.I)
LIMIT_RE = re.compile(r"computational bottleneck|limited computational resources|compute[- ]limited|"
                      r"resource constraints|could not scale|insufficient (?:memory|GPU)|"
                      r"prohibitive (?:runtime|computational)|due to (?:limited )?computational", re.I)


def section_cuts(text: str) -> tuple[int, int]:
    refs = [m.start() for m in REF_HEAD.finditer(text)]
    ref_start = refs[-1] if refs and refs[-1] > len(text) * 0.4 else len(text)
    acks = [m.start() for m in ACK_HEAD.finditer(text) if m.start() < ref_start]
    ack_start = acks[-1] if acks and acks[-1] > len(text) * 0.3 else ref_start
    return ack_start, ref_start


def windows(text: str, regex: re.Pattern) -> list[tuple[int, int, list[str]]]:
    spans = []
    for m in regex.finditer(text):
        if spans and m.start() - spans[-1][1] < MERGE:
            spans[-1][1] = m.end()
            spans[-1][2].append(m.group(0))
        else:
            spans.append([m.start(), m.end(), [m.group(0)]])
    return [(max(0, s - WINDOW), min(len(text), e + WINDOW), terms) for s, e, terms in spans]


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
    path = TEXT_DIR / f"{oid}.txt.gz"
    with gzip.open(path, "rt", encoding="utf-8") as f:
        text = f.read()
    ack_start, ref_start = section_cuts(text)
    rows = []
    for kind, regex in (("aws", AWS_RE), ("mturk", MTURK_RE)):
        for i, (s, e, terms) in enumerate(windows(text, regex)):
            sec = "references" if s >= ref_start else "acknowledgements" if s >= ack_start else "body"
            snippet = re.sub(r"\s+", " ", text[s:e]).strip()
            rows.append({
                "openalex_id": oid,
                "mention_id": f"{oid}-{kind}-{i}",
                "section": sec,
                "char_pos": s,
                "matched_terms": "; ".join(dict.fromkeys(terms)),
                "window": snippet,
                "false_friend_hint": bool(FALSE_FRIEND_RE.search(snippet)),
                "is_mturk": kind == "mturk",
            })
    aws_rows = [r for r in rows if not r["is_mturk"]]
    body = " ".join(r["window"] for r in aws_rows if r["section"] != "references" and not r["false_friend_hint"])
    cls, conf = rules_class(body) if body else ("not_in_body" if aws_rows else "no_aws_hit", None)
    main_text = text[:ref_start]
    summary = {
        "openalex_id": oid,
        "n_aws_windows_body": sum(r["section"] != "references" for r in aws_rows),
        "n_aws_windows_refs": sum(r["section"] == "references" for r in aws_rows),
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
    a = p.parse_args()
    stem = a.input.rsplit("/", 1)[-1].replace(".parquet", "")
    status = pd.read_parquet(config.DATA / "interim" / f"fetch_status_{stem}.parquet")
    ok = status.loc[status.status == "ok", "openalex_id"]

    mentions, summaries = [], []
    for oid in ok:
        rows, summary = process(oid)
        mentions += rows
        summaries.append(summary)
    m, s = pd.DataFrame(mentions), pd.DataFrame(summaries)
    m["method_version"] = s["method_version"] = config.METHOD_VERSION
    m.to_parquet(config.DATA / "interim" / f"mentions_{stem}.parquet", index=False)
    s.to_parquet(config.DATA / "interim" / f"rules_{stem}.parquet", index=False)
    print(f"{len(s)} works read, {len(m)} windows")
    print(s.rules_class.value_counts().to_string())


if __name__ == "__main__":
    main()
