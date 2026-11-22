"""Shared pipeline configuration.

Secrets are never written in the code: they are read from environment variables,
or from a `.env` file at the repository root, which git ignores.

    OPENALEX_MAILTO      team contact e-mail (required)
    OPENALEX_API_KEY     free OpenAlex key (required for the harvest)
    CORE_API_KEY         free CORE key (optional: second pass on failed downloads)
    SPRINGER_OA_API_KEY  free Springer Nature Open Access key (optional)
"""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"

METHOD_VERSION = "g02-0.5"
YEARS = list(range(2016, 2027))

# Minimal .env loader, no extra dependency.
_env = ROOT / ".env"
if _env.exists():
    for line in _env.read_text(encoding="utf-8-sig").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())

MAILTO = os.environ.get("OPENALEX_MAILTO", "")
CORE_API_KEY = os.environ.get("CORE_API_KEY", "")  # optional: second pass on failures
SPRINGER_OA_API_KEY = os.environ.get("SPRINGER_OA_API_KEY", "")  # optional: Springer Nature open access
API_KEY = os.environ.get("OPENALEX_API_KEY", "")

USER_AGENT = (
    "AlbertSchool-AWS-Datathon-Group02/0.1"
    + (f" (mailto:{MAILTO})" if MAILTO else "")
)

# Core AWS phrases.
# The bare acronym "AWS" is handled separately on purpose, because of false friends.
CORE_PHRASES = [
    "Amazon Web Services", "Amazon EC2", "Amazon S3", "SageMaker",
    "Amazon Bedrock", "AWS Lambda", "Registry of Open Data on AWS",
    "AWS Open Data", "AWS Cloud Credits", "Amazon Braket", "Amazon Redshift",
    "Amazon EMR", "Elastic MapReduce", "Amazon Athena", "AWS Batch",
]

# Extra phrases: former names, other services, programmes.
EXTRA_PHRASES = [
    "Elastic Compute Cloud", "Simple Storage Service", "EC2 instance", "S3 bucket",
    "Amazon DynamoDB", "Amazon Kinesis", "Amazon Rekognition", "Amazon Comprehend",
    "AWS Glue", "Elastic Beanstalk", "Amazon Elasticsearch Service",
    "Amazon OpenSearch", "Amazon Machine Learning", "Amazon Research Award",
    "AWS Fargate", "Amazon ECS", "Amazon EKS", "AWS Trainium", "AWS Inferentia",
    "Amazon Nova", "Amazon Titan", "AWS HealthOmics", "AWS ParallelCluster",
    "AWS IoT", "AWS Greengrass", "Amazon CloudFront", "Amazon RDS", "Amazon Aurora",
    "Amazon SQS", "AWS Step Functions", "Amazon Transcribe", "Amazon Polly",
    "Amazon Textract", "Amazon Translate", "Amazon Lex", "Amazon QuickSight",
    "Amazon Lightsail", "opendata.aws", "Open Data Sponsorship Program",
    # Added after review round 3: low noise, works the previous list missed.
    "AWS CloudFormation", "Amazon CloudWatch", "AWS Educate", "Amazon Machine Image",
    "Deep Learning AMI", "Amazon Glacier", "AWS Ground Station", "Amazon EBS",
]

ALL_PHRASES = CORE_PHRASES + EXTRA_PHRASES

# "AWS + word": catch real uses written with the acronym.
# EXACT search is mandatory: the stemmed search drops "on", so "on AWS" becomes
# "AWS" (81,135 results instead of 7,483).
EXACT_PHRASES = [
    "AWS EC2", "AWS S3", "AWS Redshift", "AWS cloud", "AWS instance", "AWS instances",
    "AWS region", "AWS account", "AWS credits", "on AWS",
]

# Bare acronym: only a random sample (team option "c"), to measure what the phrases
# miss. The most frequent false friends are excluded in the query.
BARE_ACRONYM = "AWS"
BARE_EXCLUDE = [
    "weather station", "weather stations", "automatic weather", "American Welding Society",
    "welding", "who stutter", "alcohol withdrawal", "wind speed",
]
BARE_SAMPLE_PER_YEAR = 182  # about 2,000 in total over 2016-2026
# Small sample drawn INSIDE the excluded part (false friends), to measure what the exclusion loses.
BARE_FF_SAMPLE_PER_YEAR = 18
THESES_SAMPLE_PER_YEAR = 91  # dissertations: sample of about 1,000 (team decision)

# Mechanical Turk: kept in its own query family and column (team decision),
# never mixed into the AWS counts.
MTURK_PHRASES = ["Mechanical Turk", "MTurk"]
MTURK_PASS_DATE = "2026-11-22"  # first AI readings of the Mechanical Turk pass (release v0.4)

# "Amazon Web Services" funder in OpenAlex (Crossref Funder ID 100008536),
# plus "Amazon Research Awards" (F2471752397) and "Amazon" (F2070178989).
AWS_FUNDER_IDS = ["F4320310598", "F2471752397", "F2070178989"]


def load_candidates(processed_ids: set | None = None):
    """All candidates: the AWS families, plus the Mechanical Turk works (AWS ruling of 15 Nov 2026).

    Mechanical Turk works are added only once their slice has been downloaded (an id in `processed_ids`,
    i.e. a fetch log entry), so that slices still running do not show up as unread candidates.
    """
    import pandas as pd
    c = pd.read_parquet(DATA / "candidates" / "candidates_2016_2026.parquet")
    f = DATA / "candidates" / "candidates_mturk.parquet"
    import os
    if f.exists() and os.environ.get("G02_MTURK", "1") != "0":  # G02_MTURK=0 rebuilds release v0.3 (no MTurk pass)
        mt = pd.read_parquet(f)
        mt = mt[~mt.openalex_id.isin(c.openalex_id)]
        if processed_ids is not None:
            mt = mt[mt.openalex_id.isin(processed_ids)]
        c = pd.concat([c, mt[[x for x in c.columns if x in mt.columns]]], ignore_index=True)
    return c
