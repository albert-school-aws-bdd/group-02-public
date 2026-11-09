# Group 2 · AWS × Albert School BDD — Research Cloud Footprint

**Team:** Susanna Perotti, Léna Biaggi, Léo-Paul Kerrinckx, Victor Gay-Para, Cristian Tarifa, Esteban Desert

**Question:** which research papers published in 2016-2026 actually *used* Amazon Web Services (not just mentioned it), and how did that change over ten years? Every number must trace back to a sentence in a paper, a link and the date it was read.

## About our tool
- What it does: *(to be completed with the dashboard)*
- Link to the live tool: *(to be completed)*
- How to run it: see "Run the pipeline end to end" below
- Where the data comes from: OpenAlex (search and metadata), open full texts from PMC (AWS Open Data bucket), Springer Nature OA, publishers' open-access PDFs, Unpaywall, Semantic Scholar, repository landing pages, arXiv and CORE. Details in `docs/` and `data/sizing/`.

## Current status (9 Nov 2026)
| Step | Status |
|---|---|
| Harvest (OpenAlex) | Done: **73,266 candidate works**, 2016-2026 (`data/candidates/candidates_2016_2026.parquet`, population per query family and year in `data/sizing/harvest_log.csv`) |
| Full-text download | Tested on a 636-work sample (72% of core works read); full run in progress on the team's computers |
| Passage extraction + AI reading | Tested on the sample (323 papers read, `data/reading/`) |
| Human gold set | Labelling page ready (`gold_set/`), labels in progress |
| Inventory + mentions table | Script ready (`code/build_tables.py` -> `data/papers.parquet`, `data/mentions.parquet`, CSV per year in `data/csv/`, `data/data_dictionary.md`); rebuilt as the team's results arrive |
| Quality report, dashboard, insights | To do |

## Repository layout
```
code/        pipeline scripts (no API keys inside)
skills/      aws-paper-reader: the AI-reading instructions (usable in Claude, Kiro or through an API)
.kiro/       the same skill + steering for Kiro (how to read batches in Kiro: docs/read_with_kiro.md)
data/        candidates, sizing, reading results (texts and PDFs are never versioned)
gold_set/    gold-set draw, blind cards, labelling page; later gold_labels.csv + agreement.md
quality/     quality report (to come)
dashboard/   dashboard source or link (to come)
docs/        questions for the AWS mentor; later insights, methods note, pitch
```

## Run the pipeline end to end
```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # fill in OPENALEX_MAILTO and OPENALEX_API_KEY (CORE / Springer keys optional)

# 1. Find candidates in OpenAlex (resumable; one file per query family and year)
python code/harvest_openalex.py --full
#    quick test instead: python code/harvest_openalex.py --sample 10

# 2. Get open full texts (polite: robots.txt, crawl delays, one request per host)
#    split across computers: --slice k/n ; arXiv allows one connection, so run it on ONE computer
python code/fetch_text.py --input data/candidates/candidates_2016_2026.parquet --slice 1/6 --arxiv skip
python code/fetch_text.py --input data/candidates/candidates_2016_2026.parquet --arxiv only     # arXiv computer only
#    CORE second pass on every failure in the team's shared logs (needs CORE_API_KEY)
FETCH_LOG_TAG=core python code/fetch_text.py --input data/candidates/candidates_2016_2026.parquet --core-from-shared

# 3. Cut out the passages that mention AWS (mention table) + rules pre-filter
python code/extract_mentions.py --input data/candidates/candidates_2016_2026.parquet

# 4. AI reading with skills/aws-paper-reader/SKILL.md: prepare batches, read, then load and check
python code/reading_batches.py make --stem candidates_2016_2026
python code/reading_batches.py load --stem candidates_2016_2026

# 5. Merge everything into the deliverable tables (papers + mentions; long passages are cut around their hits)
python code/build_tables.py
#    AI reading of the merged table, in batches of 40 (incremental: never re-reads a paper)
python code/reading_batches.py make --stem all
python code/reading_batches.py check --stem all --batch 137   # after reading one batch (Claude, Kiro...)
python code/reading_batches.py load --stem all && python code/build_tables.py

# 6. Gold set: draw, label on the labelling page, score
python code/gold_set.py draw --stem candidates_sample --n 323 --annotators Susanna Lena Leo-Paul Victor Cristian Esteban
python code/make_labelling_app.py
python code/gold_set.py score --stem candidates_sample
```

## To reproduce
- **Keys (free, personal, never committed):** `OPENALEX_API_KEY` + `OPENALEX_MAILTO` (required), `CORE_API_KEY` (core.ac.uk, for the second pass on failed downloads), `SPRINGER_OA_API_KEY` (optional). Put them in `.env` (see `.env.example`).
- **From our saved outputs (exact replay, no download):** `python code/build_tables.py` rebuilds `data/papers.parquet` and `data/mentions.parquet` from `data/candidates/`, `data/shared/*/` (passages, rules and fetch logs of every computer run) and `data/reading/` (AI readings).
- **From scratch:** run steps 1-5 above. Full texts and PDFs are never stored or shared (challenge rules), so a re-run downloads them again; the fetch logs record the exact URL, date and SHA-256 of every text we read, so differences can be traced. Without a CORE key a re-run recovers fewer texts (CORE added 262 texts on the first slice alone).

## Ground rules we follow
Open APIs and public data only; robots.txt and crawl delays respected (arXiv: 15 s, one connection); honest User-Agent with a contact e-mail; no PDF stored or shared (only short evidence passages and links); no API key in the code; no Google Scholar, no paywalled sites.
