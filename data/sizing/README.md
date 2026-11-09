# Sizing 2016-2026

Measured on 8 November 2026 with the OpenAlex API (`/works`, `group_by=publication_year`).

> **Provenance and limits of `sondeo_2016_2026.csv`**
>
> - **Provisional measurement.** This file was produced by hand, with requests sent from a browser, because the development environment could not reach OpenAlex yet. It is therefore not reproducible as is.
> - **Denominator to correct.** Its `all_works_with_fulltext` column counts every type of work, while the numerators count only articles and preprints.
> - **Reference version.** The output of `python code/sondeo_tamano.py` (`sondeo_<date>.csv`) replaces it. It applies the same type filter to the denominator, adds rates per 10,000 indexed works and checks the combined query.
> - **Population per query family and year** of the actual harvest is logged in `harvest_log.csv`.

- Common filter: `publication_year:2016-2026` and `type:article|preprint`.
- Each column counts the works whose full text contains the phrase, through the `fulltext.search` filter.
- `all_works_with_fulltext` is the denominator: the number of works whose full text OpenAlex indexes (`has_fulltext:true`), all types.

## Columns

| Column | Phrases searched (OR) |
|---|---|
| `core_aws_phrases` | "Amazon Web Services", "Amazon EC2", "Amazon S3", "SageMaker", "Amazon Bedrock", "AWS Lambda", "Registry of Open Data on AWS", "AWS Open Data", "AWS Cloud Credits", "Amazon Braket", "Amazon Redshift", "Amazon EMR", "Elastic MapReduce", "Amazon Athena", "AWS Batch" |
| `core_aws_phrases_plus_bare_AWS` | The same phrases, plus the bare acronym "AWS" |
| Other columns | One phrase each |

## Reading

- **Core set: 40,474 candidates over 2016-2026.** For 2026 we get 6,433 candidates, against 6,506 in the pilot.
- **With the bare acronym "AWS": 114,417 candidates**, almost three times more. The surplus holds many false friends: *automatic weather station*, *American Welding Society*.
- Yearly counts must be read with service launch dates (e.g. SageMaker launched at the end of 2017, Bedrock in 2023).
