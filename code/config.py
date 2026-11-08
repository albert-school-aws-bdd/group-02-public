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

METHOD_VERSION = "g02-0.1"
YEARS = list(range(2016, 2027))

# Chargement minimal d'un fichier .env, sans dépendance externe.
_env = ROOT / ".env"
if _env.exists():
    for line in _env.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())

MAILTO = os.environ.get("OPENALEX_MAILTO", "")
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
