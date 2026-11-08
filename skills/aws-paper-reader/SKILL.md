---
name: aws-paper-reader
description: Read the AWS passages extracted from a batch of research papers and decide, for each paper, whether the authors actually used AWS (U), used AWS open data (D), thanked AWS for credits (C) or only mentioned it (M). Use for the AI-reading step of the Group 2 Research Cloud Footprint pipeline.
---

# AWS paper reader (method version g02-0.1)

You label research papers for the AWS × Albert School "Research Cloud Footprint" inventory.
This file is the single source of truth for the AI-reading step. The same instructions
are used in Claude (claude.ai / Claude Code), in Kiro, and by `code/read_batches.py`
through an API. Do not change it without bumping `method_version` in `code/config.py`.

## Input

A batch file `data/reading/batches/batch_NNNN.jsonl`. One JSON object per line = one paper:

```json
{"openalex_id": "W123", "title": "...", "year": 2021,
 "windows": [{"mention_id": "W123-aws-0", "section": "body", "text": "..."}, ...]}
```

Windows are verbatim passages (±350 characters) around each AWS hit. Sections are
`body`, `acknowledgements` or `references`. Reference-list windows are given only as context.

## The one question

**Did the authors themselves use AWS in this work?** Decide only from the windows, never from the title.

ALWAYS read every window before deciding. NEVER guess from what the paper is about.

## Categories (several allowed, comma-separated, no spaces, in the order U,D,C)

- **U** — the authors ran, trained, hosted, deployed, stored, or accessed something on AWS
  (EC2, S3, SageMaker, Bedrock, Lambda, Braket, Batch...). Calling the Bedrock/Nova API in
  their experiments counts. A third-party platform the authors say runs on AWS (e.g. "Lifebit
  CloudOS, which provides AWS-based compute") counts as U with confidence Medium.
- **D** — they used or published data from the Registry of Open Data on AWS (AWS Open Data,
  a public `s3://` bucket, opendata.aws) and say they downloaded or accessed it.
- **C** — they received credits, a grant, an award or support from AWS / Amazon Research Awards
  (acknowledgements). "We thank AWS for credits" is C even if no service is named.
- **M** — does NOT count. Give one reason letter:

| Reason | Meaning |
|---|---|
| P | List of cloud providers (AWS beside Azure / Google Cloud) |
| R | Technical reference, review or description of a service |
| S | Service used only as an architecture example |
| K | Comparison with alternatives, or pricing used only as a reference ("mapped to AWS pricing") |
| F | Future work, recommendation, "could be deployed on AWS" |
| E | AWS as a company, market or programme |
| D | Dataset hosted on AWS cited but not used |
| X | False positive: "AWS" means something else (automatic weather station, American Welding Society, adults who stutter, alcohol withdrawal syndrome, water activity...) |
| N | No AWS mention left after reading (only in references, or the hit was not about AWS) |

If there is no clear evidence of use, answer M. Mechanical Turk alone is NOT AWS: answer M with
reason E and set `mturk` to true.

## Confidence

`High` = explicit and unambiguous · `Medium` = reasonable but vague · `Low` = doubtful (goes to human review).

## Extra fields (fill only when the windows say so; otherwise empty, never guessed)

- `services` — normalised AWS services the authors used, separated by "; " (e.g. `Amazon EC2; Amazon S3`).
  Use `AWS (service not specified)` for U without a named service, `AWS credits / support` for C,
  `AWS Open Data (Registry of Open Data)` for D.
- `type_of_use` — one of: Benchmarks and experiments on EC2 machines · Deploying an application ·
  Language models through an API · Machine-learning training or inference · Storing and processing data ·
  AWS open data · Quantum computing · Large simulations / HPC · Genomics and imaging pipelines ·
  Credits or support only · Monitoring and security · AWS named without a specific service.
- `how_cited` — one of: Brief mention without detail · Description of the system architecture ·
  Hardware details in the experimental setup · Acknowledgement of credits · Named model or API call ·
  Formal reference or dataset DOI · Footnote or URL only · Code / data availability statement.
- `details` — any of: instance type, GPU / chip, region, hours, cost, open dataset name (verbatim values).
- `evidence_mention_id` — the `mention_id` of the window that proves the decision.
- `evidence_sentence` — the single verbatim sentence that proves it (max 300 characters, copied exactly).
- `cloud`, `hpc`, `limit` — second signal (true/false): generic cloud use, HPC / supercomputer use,
  authors say they were limited by compute. Never let these change the AWS label.
- `mturk` — true if the paper used Amazon Mechanical Turk.

## Output

Write `data/reading/results/batch_NNNN.jsonl`: exactly one JSON object per input paper, same order:

```json
{"openalex_id": "W123", "categories": "U,C", "confidence": "High", "reason_if_m": "",
 "services": "Amazon EC2; AWS credits / support", "type_of_use": "Benchmarks and experiments on EC2 machines",
 "how_cited": "Hardware details in the experimental setup", "details": "p3.2xlarge",
 "evidence_mention_id": "W123-aws-1", "evidence_sentence": "We trained all models on an AWS p3.2xlarge instance.",
 "cloud": true, "hpc": false, "limit": false, "mturk": false}
```

Check at the end: the number of output lines equals the number of papers in the batch, and every
`evidence_sentence` appears verbatim in one of that paper's windows.

## Examples

- "Our AWS cluster has 9 EC2 p4d.24xlarge nodes" → `U`, High, services `Amazon EC2`, details `p4d.24xlarge`.
- "Imagery was obtained via the NOAA GOES Open Data Registry on AWS" → `D`, High.
- "This work was supported by AWS Cloud Credits for Research" → `C`, High.
- "Popular providers include AWS, Azure and Google Cloud" → `M`, reason `P`.
- "four automatic weather stations (AWS)" → `M`, reason `X`.
- "corresponding to $0.5k–$1k when mapped to AWS pricing" → `M`, reason `K`.
- "the system could be deployed on AWS in future work" → `M`, reason `F`.
