#!/usr/bin/env bash
# Run one computer's share of the full-text download, then share ONLY the short evidence
# passages and the provenance log (never full texts or PDFs: challenge rules).
#
# Usage (from the repository root):
#   bash scripts/run_slice.sh 3 6 you@albertschool.com          # slice 3 of 6, no arXiv
#   bash scripts/run_slice.sh arxiv 6 you@albertschool.com      # the ONE computer that does arXiv
#   INPUT=data/candidates/candidates_mturk.parquet bash scripts/run_slice.sh 3 6 you@albertschool.com   # Mechanical Turk pass
#
# Safe to stop and restart at any time: finished works are never fetched twice.
set -euo pipefail

SLICE="${1:?slice number (1..N) or 'arxiv'}"
N="${2:-6}"
EMAIL="${3:?your contact e-mail (sent to the sites we download from, as the rules ask)}"
INPUT="${INPUT:-data/candidates/candidates_2016_2026.parquet}"   # INPUT=data/candidates/candidates_mturk.parquet for the Mechanical Turk pass
PREFIX=""; [[ "$INPUT" == *mturk* ]] && PREFIX="mturk_"   # macOS bash 3.2: no case inside $( )
TAG=${PREFIX}$([ "$SLICE" = "arxiv" ] && echo "arxiv" || echo "slice${SLICE}of${N}")

cd "$(dirname "$0")/.."
command -v python3 >/dev/null || { echo "Install Python 3 first (python.org)"; exit 1; }

if [ ! -d .venv ]; then python3 -m venv .venv; fi
# shellcheck disable=SC1091
source .venv/bin/activate
pip install -q -r requirements.txt

mkdir -p data/interim data/raw/text   # not versioned: create them on a fresh clone
touch .env
grep -q '^OPENALEX_MAILTO=' .env || echo "OPENALEX_MAILTO=${EMAIL}" >> .env

# Keep this computer awake while it works (macOS: caffeinate; Linux: systemd-inhibit if present).
KEEP=""
if command -v caffeinate >/dev/null; then KEEP="caffeinate -i"; elif command -v systemd-inhibit >/dev/null; then KEEP="systemd-inhibit --what=idle:sleep"; fi

# Each computer writes its own log, so logs never collide when shared.
export FETCH_LOG_TAG="$TAG"

if [ "$SLICE" = "arxiv" ]; then
  $KEEP python code/fetch_text.py --input "$INPUT" --arxiv only
else
  # Mechanical Turk pass: no separate arXiv computer, each computer falls back on arXiv itself (15 s per request each)
  ARX=$([ -n "$PREFIX" ] && echo include || echo skip)
  $KEEP python code/fetch_text.py --input "$INPUT" --slice "${SLICE}/${N}" --arxiv "$ARX"
fi

python code/extract_mentions.py --input "$INPUT" --tag "$TAG" --logs "fetch_log_${TAG}.jsonl"   # only this run's texts

# Share the short passages + provenance log only.
# A Mac where git was never used has no author name: set one for this repository only.
git config user.email >/dev/null || git config user.email "${EMAIL}"
git config user.name >/dev/null || git config user.name "${EMAIL%%@*}"
mkdir -p "data/shared/${TAG}"
cp "data/interim/fetch_log_${TAG}.jsonl" "data/shared/${TAG}/fetch_log.jsonl"
cp "data/interim/mentions_${TAG}.parquet" "data/shared/${TAG}/mentions.parquet"
cp "data/interim/rules_${TAG}.parquet" "data/shared/${TAG}/rules.parquet"
git add "data/shared/${TAG}"
git commit -m "Full-text pass ${TAG}: passages and provenance log" || true
git pull --rebase --autostash -q && git push -q
echo "Done: ${TAG} shared on GitHub. You can run this again later to resume or retry."
