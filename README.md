# Group 2 · AWS × Albert School BDD — Research Cloud Footprint

**Team:** Susanna Perotti, Léna Biaggi, Léo-Paul Kerrinckx, Victor Gay-Para, Cristian Tarifa, Esteban Desert

**Question:** which research papers published in 2016-2026 actually *used* Amazon Web Services (not just mentioned it), and how did that change over ten years? Every number must trace back to a sentence in a paper, a link and the date it was read.

## About our tool
- **What it does:** a public website that answers, for 2016-2026, *which research papers actually used AWS, how, where and in which fields*. Every number opens the list of papers behind it, and every paper shows the verbatim sentence that proves it, the link to the text we read and the date we read it. It also lets anyone check a new paper (paste a DOI or drop a PDF), compare fields, countries or services, export the data, and query it from Claude, ChatGPT or any MCP client through our MCP server.
- **Live tool:** https://aws-research-footprint.vercel.app (MCP server: https://aws-research-footprint.vercel.app/api/mcp)
- **How to run it:** the website needs no Python: `cd dashboard && npm install && npm run dev` (it reads `dashboard/public/data/`). The data pipeline is below ("Run the pipeline end to end").
- **Where the data comes from:** OpenAlex (search and metadata); open full texts from PubMed Central, publishers' open-access PDFs, Unpaywall, Semantic Scholar, repository landing pages, arXiv and CORE. No PDF or full text is stored: only the short passages around each AWS term, with their link and date.

## Results (data release v0.4, 26 Nov 2026, method g02-0.5)
| | |
|---|---|
| Candidate papers (OpenAlex, 2016-2026; AWS terms + every work mentioning Mechanical Turk) | 130,209 |
| Open full texts read | 88,489 (68 %) |
| Papers with an AWS or Mechanical Turk passage in the body, all read by AI | 72,410 |
| **Confirmed papers** (used AWS, AWS open data or AWS credits) | **32,494**: 17,106 using other AWS services, open data or credits + 15,388 whose only AWS service is Amazon Mechanical Turk (44 of them also thank AWS credits) (strict count, no edge-case rule: 15,979) |
| ... used AWS / AWS open data / AWS credits | 30,985 / 817 / 1,698 |
| Mention only (not counted) | 39,916 |
| Human gold set | 533 papers, each labelled blind by two team members (1,066 labels). Wave 1 (323 papers): the 47 disagreements settled by a third team member (`gold_set/adjudication.csv`). Wave 2 (210 papers across every pipeline outcome): 29 disagreements settled by a blind independent reading and reviewed by a team member (`gold_set/adjudication_wave2.csv`) |
| AI reading vs humans ("counted or not", wave 1) | precision 0.98 [0.94-0.99], recall 0.96 [0.92-0.98] after adjudication; 0.90 / 0.80 if every human disagreement counts as an AI error |
| Whole pipeline vs humans (wave 2) | precision 1.00 [0.94-1.00], recall 0.88 [0.80-0.96] among papers with an open text (0.95 without the 4 papers affected by AWS's rulings) |
| Mechanical Turk papers (not in the gold set) | blind AI spot-check of 100: 89 of 92 decidable show the authors' own use (0.97 [0.91-0.99], `quality/mturk_spotcheck.csv`) |

Every confirmed paper keeps its evidence sentence verbatim inside its own passage in the mentions table (checked by `code/build_tables.py`). Papers without an open text are reported as coverage, never guessed.

AWS's rulings of 15 Nov 2026 (e-mail recorded in `docs/questions_for_mentor.md`: Mechanical Turk counts; AWS-based platforms alone do not; Amazon authors on their own systems count; an Amazon Research Award alone is not credits) are applied. After the ruling, the 59,040 OpenAlex works that mention Mechanical Turk were harvested, downloaded in six slices on the team's computers and read by AI (`docs/mturk_addendum.md`); 327 works were left unread in the arXiv queue. Release v0.3 (17,201 papers, before the Mechanical Turk pass) can be rebuilt with `G02_MTURK=0 python code/build_tables.py`.

Deliverables: inventory `data/papers.parquet` (+ CSV per year in `data/csv/`, dictionary in `data/data_dictionary.md`), mentions table `data/mentions.parquet`, human gold set `gold_set/gold_labels.csv` and `gold_set/agreement.md` (kit format; raw files `labels_human.csv`, `assignment.csv`, `adjudication.csv`), quality report `quality/quality_report.md`, insights `docs/insights.pdf` (source `docs/analysis_note.md`), methods note `docs/methods_note.pdf` (source `docs/methods_note.md`), dashboard `dashboard/` (live link above).

## Added for the final (21-23 Nov 2026)

- **Opportunities for AWS** (`/opportunities`, MCP tool `opportunities`, `code/opportunities.py`): AWS use per 10,000 published works by field and country (OpenAlex totals), institutions to target, credits and what follows them, Amazon Research Award conversion, generative AI on AWS, adoption delay of new services, other clouds, reused open data, prospects; five recommendations, each with its number.
- **Weekly automatic refresh** (`.github/workflows/refresh.yml`, `code/refresh.py`): every Monday, the works OpenAlex added are harvested, their open texts read, AI-read with the same method, the inventory rebuilt, a data release published and the site redeployed. Waiting for GitHub Actions to be enabled on the organisation.
- **Theme alerts and Manage page** (`/manage`, `code/alerts.py`, `/api/alerts/*`): AWS teams subscribe to themes (Bedrock, SageMaker, credits, health...) with double opt-in and get a weekly e-mail of the new confirmed papers with their sentence; addresses are kept only by the e-mail service.
- **Real fill rate**: no placeholder text in the inventory; fill rate per field in `quality/quality_report.md` (84 % on average over the 31 fields).
- **2026 normalised**: confirmed papers divided by the share of texts read, 2026 annualised as a projection (`docs/insights_numbers.md`).
- **Gold set wave 2: the whole pipeline measured**: 210 more papers drawn across every pipeline outcome (confirmed, mention only, references only, no AWS term), labelled blind by two team members each (420 labels; `code/gold_extend.py`, `code/gold_wave2.py`). End-to-end precision 1.00 [0.94-1.00], recall 0.88 [0.80-0.96] among papers with an open text (0.95 [0.90-0.99] without the 4 papers affected by AWS's rulings, which the labelling guide predates). The gold set now has **533 papers** (1,066 labels) in `gold_set/gold_labels.csv`.
- **Final presentation**: `docs/final_presentation.pdf` (team deck), speaker script `docs/pitch_script.md` and `docs/presentation_script_v04.pdf`, live demo script `docs/demo_script.md`, brief `docs/presentation_brief.md`; alternative deck `docs/final_presentation_alt.pdf`.

## Where to find what (for reviewers)

| You want to check... | Where |
|---|---|
| Any number on the site, down to the papers behind it | Click the chart, bar, map country or matrix cell: it opens the list of papers; each paper page shows its verbatim sentence, the link to the text read and the date read (e.g. `/papers`, `/papers/<OpenAlex id>`) |
| How we count, accuracy of the AI reading, gold set | `/method` on the site; `docs/methods_note.md`; `quality/quality_report.md` |
| Data releases | `/releases` on the site; `data/releases.json` |
| Opportunities for AWS, alerts, refresh | `/opportunities`, `/manage`; `code/opportunities.py`, `code/refresh.py`, `code/alerts.py`, `.github/workflows/refresh.yml` |
| Screens | `/growth` (by year), `/services`, `/stack` (services used together), `/fields`, `/countries` (world map), `/usage` (type of use, other clouds), `/funding` and `/credits`, `/open-data`, `/compare`, `/check` (check any paper by DOI or PDF) |
| The inventory and the mentions table | `data/papers.parquet`, `data/mentions.parquet` (CSV per year in `data/csv/`); every column is described in `data/data_dictionary.md` |
| The 31 fields of the kit (doc 03) | the first 31 columns of `data/papers.parquet`, in the kit's order (from `DOI / link` to `Open-access status`), then the required `year`, `source`, `method_version`, `date_read`; our extra columns come after |
| Human gold set | `gold_set/gold_labels.csv` (kit format: label_a, label_b, label_final...) and `gold_set/agreement.md` (agreement and rules on disagreements); raw labels in `labels_human.csv` |
| The reading method given to the AI | `skills/aws-paper-reader/SKILL.md` (version g02-0.5) |
| Query the data from an AI assistant | MCP server `https://aws-research-footprint.vercel.app/api/mcp` (tools: `search_papers`, `get_paper`, `stats`, `method`); setup steps in the site's "Connect MCP" panel |

## Repository layout
```
code/        pipeline scripts (no API keys inside)
skills/      aws-paper-reader: the AI-reading instructions (usable in Claude, Kiro or through an API)
.kiro/       the same skill + steering for Kiro (how to read batches in Kiro: docs/read_with_kiro.md)
data/        candidates, sizing, reading results (texts and PDFs are never versioned)
gold_set/    gold-set draw, blind cards, labelling page, human labels, adjudication of disagreements
quality/     quality report and gold-set scores (rebuilt by code/quality_report.py)
dashboard/   the website and MCP server (Next.js, deployed on Vercel)
docs/        analysis note, methods note, numbers behind the analysis, team guides
```

## Run the pipeline end to end

**Two ways to reproduce.** *Fast (minutes, no keys):* every table, the quality report, the analysis numbers and the website data are rebuilt from the logs, passages and readings stored in this repository: `python code/build_tables.py && python code/quality_report.py && python code/export_dashboard.py && python code/insights.py`. *Full (days):* re-harvest OpenAlex (free key), download the open full texts (we split the 72,863 candidates over six computers, about 3-4 hours each, plus about 56 hours for arXiv at its 15-second delay) and re-run the AI reading (about 1,200 batches; with Claude Haiku 5.5, about 4 hours with 14 parallel runs).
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

#    reading many batches at once with headless Claude runs (same skill, same check), e.g. 14 in parallel:
seq 137 1158 | xargs -P 14 -I{} bash scripts/read_batch_headless.sh {}
#    after a change of method, re-read only the papers concerned (here: the AWS rulings of 15 Nov 2026)
seq 0 101 | STEM=rules05 xargs -P 14 -I{} bash scripts/read_batch_headless.sh {}

# 6. Gold set: draw, label on the labelling page, then quality report (precision / recall with 95 % intervals)
python code/gold_set.py draw --stem candidates_sample --n 323 --annotators Susanna Lena Leo-Paul Victor Cristian Esteban
python code/make_labelling_app.py
python code/quality_report.py

# 7. Website data, analysis numbers, deploy
python code/export_dashboard.py && python code/insights.py
bash scripts/deploy_site.sh
```

## To reproduce
- **Keys (free, personal, never committed):** `OPENALEX_API_KEY` + `OPENALEX_MAILTO` (required), `CORE_API_KEY` (core.ac.uk, for the second pass on failed downloads), `SPRINGER_OA_API_KEY` (optional). Put them in `.env` (see `.env.example`).
- **From our saved outputs (exact replay, no download):** `python code/build_tables.py` rebuilds `data/papers.parquet` and `data/mentions.parquet` from `data/candidates/`, `data/shared/*/` (passages, rules and fetch logs of every computer run) and `data/reading/` (AI readings).
- **From scratch:** run steps 1-5 above. Full texts and PDFs are never stored or shared (challenge rules), so a re-run downloads them again; the fetch logs record the exact URL, date and SHA-256 of every text we read, so differences can be traced. Without a CORE key a re-run recovers fewer texts (CORE added 262 texts on the first slice alone).

## Ground rules we follow
Open APIs and public data only; robots.txt and crawl delays respected (arXiv: 15 s, one connection); honest User-Agent with a contact e-mail; no PDF stored or shared (only short evidence passages and links); no API key in the code; no Google Scholar, no paywalled sites.
