"""Configuration partagée du pipeline.

Les secrets ne sont jamais écrits dans le code : ils se lisent dans des
variables d'environnement, ou dans un fichier `.env` à la racine, ignoré
par git.

    OPENALEX_MAILTO   e-mail de contact de l'équipe (obligatoire)
    OPENALEX_API_KEY  clé gratuite OpenAlex (recommandée)
"""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"

METHOD_VERSION = "g02-0.3"
YEARS = list(range(2016, 2027))

# Chargement minimal d'un fichier .env, sans dépendance externe.
_env = ROOT / ".env"
if _env.exists():
    for line in _env.read_text(encoding="utf-8").splitlines():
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

# Expressions AWS principales.
# Le sigle seul « AWS » est volontairement traité à part, à cause des faux amis.
CORE_PHRASES = [
    "Amazon Web Services", "Amazon EC2", "Amazon S3", "SageMaker",
    "Amazon Bedrock", "AWS Lambda", "Registry of Open Data on AWS",
    "AWS Open Data", "AWS Cloud Credits", "Amazon Braket", "Amazon Redshift",
    "Amazon EMR", "Elastic MapReduce", "Amazon Athena", "AWS Batch",
]

# Expressions supplémentaires : anciens noms, autres services, programmes.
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
    # Ajouts revue n° 3 : peu de bruit, travaux non trouvés par la liste précédente.
    "AWS CloudFormation", "Amazon CloudWatch", "AWS Educate", "Amazon Machine Image",
    "Deep Learning AMI", "Amazon Glacier", "AWS Ground Station", "Amazon EBS",
]

ALL_PHRASES = CORE_PHRASES + EXTRA_PHRASES

# « AWS + mot » : attrapent les vraies utilisations écrites avec le sigle.
# Recherche EXACTE obligatoire : en recherche approximative, OpenAlex ignore
# « on » et « on AWS » devient « AWS » (81 135 résultats au lieu de 7 483).
EXACT_PHRASES = [
    "AWS EC2", "AWS S3", "AWS Redshift", "AWS cloud", "AWS instance", "AWS instances",
    "AWS region", "AWS account", "AWS credits", "on AWS",
]

# Le sigle seul : seulement un échantillon (option « c »), pour mesurer ce que
# les expressions ratent. Les faux amis les plus fréquents sont exclus.
BARE_ACRONYM = "AWS"
BARE_EXCLUDE = [
    "weather station", "weather stations", "automatic weather", "American Welding Society",
    "welding", "who stutter", "alcohol withdrawal", "wind speed",
]
BARE_SAMPLE_PER_YEAR = 182  # ≈ 2 000 au total sur 2016-2026
# Petit échantillon tiré DANS la partie exclue (faux amis), pour mesurer ce que l'exclusion fait perdre.
BARE_FF_SAMPLE_PER_YEAR = 18
THESES_SAMPLE_PER_YEAR = 91  # thèses : échantillon ≈ 1 000 (décision de l'équipe)

# Mechanical Turk : collecté dans une requête et une colonne à part
# (décision de l'équipe), jamais mélangé aux comptages AWS.
MTURK_PHRASES = ["Mechanical Turk", "MTurk"]

# Financeur « Amazon Web Services » dans OpenAlex (Crossref Funder ID 100008536).
# + « Amazon Research Awards » (F2471752397) et « Amazon » (F2070178989).
AWS_FUNDER_IDS = ["F4320310598", "F2471752397", "F2070178989"]
