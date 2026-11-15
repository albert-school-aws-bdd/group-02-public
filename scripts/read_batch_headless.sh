#!/usr/bin/env bash
# Read one AI-reading batch with a headless Claude run (same skill, same check as every other reader).
#   bash scripts/read_batch_headless.sh 137 [model]      (model: haiku by default; STEM=rules05 for another batch set)
set -u
cd "$(dirname "$0")/.."
N=$(printf "%04d" "$1"); M="${2:-haiku}"
MODEL_NAME=$([ "$M" = "haiku" ] && echo "Claude Haiku 5.5" || echo "Claude ${M^} 5.5")
RES="data/reading/results/${STEM:-all}/batch_$N.jsonl"
LOG="${READ_LOG_DIR:-/tmp}/batch_$N.json"
if [ -f "$RES" ] && python3 code/reading_batches.py check --stem ${STEM:-all} --batch "$1" >/dev/null 2>&1; then echo "$N already OK"; exit 0; fi
PROMPT="Read skills/aws-paper-reader/SKILL.md and follow it exactly. Read data/reading/batches/${STEM:-all}/batch_$N.jsonl and write data/reading/results/${STEM:-all}/batch_$N.jsonl and data/reading/results/${STEM:-all}/batch_$N.meta.json exactly as the skill says (reader: \"Claude headless\", model: \"$MODEL_NAME\"). Read every window of every paper yourself; never use scripts, keyword rules or other result files to decide. Do not modify any other file and do not run git. When done run: python3 code/reading_batches.py check --stem ${STEM:-all} --batch $1 and fix every PROBLEM it reports. Reply with the last line of the check."
for attempt in 1 2; do
  timeout 1500 claude -p "$PROMPT" --model "$M" --output-format json \
    --allowedTools "Read" "Write" "Edit" "Glob" "Grep" "Bash(python3 code/reading_batches.py check:*)" < /dev/null > "$LOG" 2>&1
  if python3 code/reading_batches.py check --stem ${STEM:-all} --batch "$1" >/dev/null 2>&1; then echo "$N OK"; exit 0; fi
done
echo "$N FAILED"; exit 1
