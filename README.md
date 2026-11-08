# Group 2 · AWS × Albert School BDD

**Team:** Susanna Perotti, Léna Biaggi, Léo-Paul Kerrinckx, Victor Gay-Para, Cristian Tarifa, Esteban Desert

**Put here:** your code and the data you extract.

**Due Sunday 15 November, 23:59:** submit on Inside the link to your working tool and the link to this repository. No presentation is needed for this submission.

## About our tool
- What it does: *(to be completed)*
- Link to the live tool: *(to be completed)*
- How to run it: see "Run the pipeline" below
- Where the data comes from: OpenAlex (metadata and full-text search) and open-access full texts; see `data/sizing/README.md`

## Scope
All years from 2016 to 2026. Sizing (8 Nov 2026):
- 40,474 candidate papers on the core AWS phrases;
- 114,417 candidate papers when the bare acronym "AWS" is added.

Details are in `data/sizing/`.

## Repository layout
```
code/        pipeline scripts (no API keys inside)
data/        sizing, then papers / mentions tables (Parquet + CSV)
gold_set/    gold_labels.csv + agreement.md
quality/     quality_report.md
dashboard/   dashboard source or link
docs/        insights, methods note, pitch
```

## Run the pipeline
```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # then set OPENALEX_MAILTO (and OPENALEX_API_KEY)
python code/sondeo_tamano.py      # step 0: candidates per year and phrase
```
