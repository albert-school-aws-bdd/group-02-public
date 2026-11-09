---
inclusion: always
---

# Group 2 · AWS Research Cloud Footprint (2016-2026)

Repository of Group 2 for the AWS × Albert School datathon. Goal: find research papers from 2016-2026 that actually USED Amazon Web Services (not just mentioned it), with every number traceable to a verbatim sentence, a link and a date read.

Rules for any work in this repository:
- Everything written in the repository is in English.
- Never put an API key in a file other than `.env` (gitignored).
- Never store or commit PDFs or full texts; only short passages, links and provenance logs.
- Decisions about method belong to the team: do not change `skills/aws-paper-reader/SKILL.md`, `code/` or `data/` unless the task asks for it.

AI reading of papers: use the skill `aws-paper-reader` (`.kiro/skills/aws-paper-reader/SKILL.md`, same text as `skills/aws-paper-reader/SKILL.md`). The step-by-step guide for teammates is `docs/read_with_kiro.md`. When reading a batch, write only `data/reading/results/all/batch_NNNN.jsonl` and `batch_NNNN.meta.json`, then run `python code/reading_batches.py check --stem all --batch NNNN`.
