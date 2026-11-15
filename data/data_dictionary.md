# Data dictionary (Group 2, 2016-2026)

Built by `python code/build_tables.py` from the candidates, the team's fetch logs, the mention passages, the rules pre-filter and the AI readings. Re-run it at any time: it always rebuilds everything from the saved inputs.

| File | One row per | Rows |
|---|---|---|
| `data/papers.parquet` (+ `data/csv/papers_<year>.csv`) | paper (versions of the same paper merged) | ~72,500 |
| `data/mentions.parquet` (+ `data/csv/mentions_<year>.csv`) | AWS (or Mechanical Turk) passage found in an open full text | grows as texts arrive |
| `data/duplicates.csv` | work merged into another version of the same paper | ~750 |

CSV files are split by year (one file would pass GitHub's 100 MB limit) and saved in UTF-8 with BOM, so Excel opens them correctly.

## papers: the kit's 31 fields (doc 03), in the kit's order

Same names, meanings and values as the pilot (kit `docs/03_data_dictionary.md`), with these differences:

| # | Field | Group 2 notes |
|---|---|---|
| 1 | DOI / link | DOI, else `https://openalex.org/<id>` |
| 4 | Classification | Pilot values plus three more "Not analysed" values (below) |
| 5 | Confidence | From the AI reading |
| 6 | Method | `Read by AI`. Unlike the pilot, the rules never confirm a paper on their own: they only pre-filter, and every paper with an AWS passage in its body is read by AI |
| 7 | AWS services | From the AI reading, plus the pseudo-services for C and D |
| 8 | Sentence describing the use | Verbatim evidence sentence chosen by the AI (checked to be verbatim in the passage). Max 500 characters |
| 15 | Funder | OpenAlex funders + "Amazon Web Services (credits)" when the paper is C |
| 16 | Estimated AWS cost | Label only, as in the pilot |
| 17 | Found with | Our query families (see `data/sizing/README.md`) in words |
| 18 | PDF | URL of the open text actually read (PMC, publisher PDF, arXiv, CORE…); empty if no text was read |
| 19 | How AWS is cited | AI reason for a mention, in words (adds "affiliation" and "used by a cited work") |
| 20-21 | Country | Country names (ISO codes kept in `*_country_code`) |
| 24 | Type of use | The kit's values, plus three finer AI values: `Large simulations / HPC`, `Genomics and imaging pipelines`. Kit rules only if the AI gave none |
| 25-26 | How described / details | AI reading; details detected in the evidence sentence with the kit's labels |
| 28 | Venue type | Adds `Conference proceedings` and `Book` |
| 30 | Also on a preprint server | `yes` if OpenAlex says so or a preprint version was merged into this row |

### Values of Classification

Confirmed (counted): `Used AWS`, `AWS open data`, `AWS credits / support`, and their combinations joined by ` + ` in the order U, D, C.
Not counted: `Mention only (not counted)`, `Only in the reference list`.
Not analysed:

| Value | Meaning |
|---|---|
| Not analysed: awaiting AI reading | Text read and AWS passages found in the body; AI reading not done yet (the rules' guess is in `rules_class`) |
| Not analysed: download failed | An open copy exists but every source refused or failed (403, robots.txt, not a PDF…) |
| Not analysed: no open full text | No open copy found anywhere |
| Not analysed: AWS term not found in the open text | Text read, but none of our AWS terms appears in it (OpenAlex matched on something we do not see, e.g. a different version) |
| Not analysed: text downloaded, passages not yet shared | Text on a team computer, passages not yet pushed to GitHub |
| Not analysed: not yet downloaded | Download still to run |

## papers: fields required by the kit on top of the 31

| Field | Meaning |
|---|---|
| year | Publication year (OpenAlex) |
| source | `OpenAlex (search, metadata)` + where the full text came from |
| method_version | Version of our method (`config.METHOD_VERSION`) |
| date_read | Date the full text was read (UTC) |

## papers: extra fields

| Field | Meaning |
|---|---|
| openalex_id | OpenAlex work id of the row |
| publication_type | article, conference-paper, preprint, dissertation |
| language | OpenAlex language code |
| is_confirmed / is_used / is_open_data / is_credits | Booleans for counting (a paper can be in several groups) |
| full_text_status | Last download outcome: ok, download_failed, no_open_fulltext, text_without_aws, pending_arxiv, not_yet_fetched |
| full_text_source | pmc_s3, europepmc, springer, oa_pdf, unpaywall, semantic_scholar, landing_pdf, arxiv, core |
| rules_class | Rules pre-filter: combination of U/D/C, M, not_in_body, no_aws_hit |
| ai_categories | Raw AI categories (e.g. `U,C`), empty if not read by AI |
| reason_letter_if_mention | AI reason letter (P, R, S, K, F, E, D, X, N, A, W), see `skills/aws-paper-reader/SKILL.md` |
| edge_rule | Provisional edge rule the AI applied, empty if none. Strict count = rows with an empty edge_rule; broad count = all |
| evidence_mention_id / evidence_section | The passage that proves the decision, links to `mentions` |
| evidence_from_version | When another version of the paper (e.g. its preprint) was the one read |
| other_versions | OpenAlex ids merged into this row (also in `duplicates.csv`) |
| n_aws_mentions_body / _refs | Number of AWS passages outside / inside the reference list |
| mturk_mentioned | `yes` if Mechanical Turk appears in the text. Since method g02-0.5 (AWS ruling, 15 Nov 2026) Mechanical Turk used by the authors counts as AWS use (service "Amazon Mechanical Turk") |
| cloud_signal, cloud_keywords, hpc_use, compute_limit | Second signal (kit doc 03, planned fields), from rules and AI |
| first/last_author_country_code | ISO country codes |
| funder_ids, pmcid | OpenAlex funder ids, PubMed Central id |
| sample_weight | Design weight: 1 for works found by a full query; population / sample for works found only by a sampled family (bare "AWS", theses). Estimates must also correct for sampled works not analysed (done in the quality report) |
| date_metadata_retrieved | Date of the OpenAlex harvest |

## mentions

| Field | Meaning |
|---|---|
| mention_id | `<openalex id>-aws-<n>`; `.k` suffix when a long passage was cut around its hits |
| openalex_id | Work the text belongs to |
| paper_id | Row of `papers` this mention belongs to (differs when the work was merged into another version) |
| DOI / link, year | As in papers |
| section | body, acknowledgements, references, references_uncertain (reference zone without bibliographic cues, e.g. a caption), after_references (appendix) |
| matched_terms | AWS terms found in the passage |
| sentence | The passage, verbatim from the open text (whitespace normalised), at most 1,500 characters; longer passages are cut into non-overlapping pieces around their hits |
| kind | AWS or Mechanical Turk |
| false_friend_hint | Every hit sits next to a false-friend word (weather station, welding…) |
| char_pos | Position of the passage in the text |
| text_source, text_url, date_read | Where and when the text was read |
| method_version | Version of the extraction |
| produced_by | File the passage came from (which computer's run) |

## duplicates

`openalex_id, doi, title, year, type, duplicate_of, match`. Merges are conservative:
- `same DOI`: two OpenAlex records with the same DOI **and** a similar title (similarity >= 0.8; supplements sharing a DOI are not merged);
- `preprint with the same title and first author`: a preprint merged into the published version (normalised title of at least 30 characters, same first-author surname). Distinct published versions (journal vs conference) are never merged.

The published version keeps the row (and its year); the best analysis among the versions is used and `evidence_from_version` says which one.

## Provenance rule

Each work keeps one fetch-log entry: the best outcome (ok > AWS term not found > failed > no open copy > waiting for arXiv), then the latest. Its passages, rules and AI reading are used only if they come from the same computer run as that entry (`produced_by`), so the sentence, the link and the date always refer to the same text. `build_tables.py` prints a TRACEABILITY PROBLEM line if a confirmed paper lacks a sentence, a link or a date.

| `amazon_research_award` | "yes" if the paper's passages name an Amazon Research Award (or Amazon faculty / ML research award). Collected, not counted as AWS credits (AWS ruling, 15 Nov 2026). |
