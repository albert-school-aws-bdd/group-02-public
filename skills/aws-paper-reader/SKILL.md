---
name: aws-paper-reader
description: Read the AWS passages extracted from a batch of research papers and decide, for each paper, whether the authors actually used AWS (U), used AWS open data (D), thanked AWS for credits (C) or only mentioned it (M). Use for the AI-reading step of the Group 2 Research Cloud Footprint pipeline.
---

# AWS paper reader (method version g02-0.5)

You label research papers for the AWS × Albert School "Research Cloud Footprint" inventory.
This file is the single source of truth for the AI-reading step. The same instructions
are used in Claude (claude.ai / Claude Code), in Kiro, or through an API
(Claude via Amazon Bedrock or Anthropic). Do not change it without bumping `method_version` in `code/config.py`.

## Input

A batch file `data/reading/batches/<stem>/batch_NNNN.jsonl`. One JSON object per line = one paper:

```json
{"openalex_id": "W123", "title": "...", "year": 2021,
 "windows": [{"mention_id": "W123-aws-0", "section": "body", "text": "..."}, ...]}
```

Windows are verbatim passages (±350 characters) around each AWS hit, best evidence first. Sections:
`acknowledgements`, `body`, `after_references` (appendix, supplementary, late funding: read as body),
`references_uncertain` (inside the reference zone but with no bibliographic cues: often a caption or
footnote, may prove use) and `references` (bibliography: context only).

## The one question

**Did the authors themselves use AWS in this work?** Decide only from the windows, never from the title.

ALWAYS read every window before deciding. NEVER guess from what the paper is about.

## Categories (several allowed, comma-separated, no spaces, in the order U,D,C)

- **U** — the authors ran, trained, hosted, deployed, stored, or accessed something on AWS
  (EC2, S3, SageMaker, Bedrock, Lambda, Braket, Batch, **Amazon Mechanical Turk**...). Calling the
  Bedrock/Nova API in their experiments counts. **Recruiting participants or labellers on Amazon
  Mechanical Turk counts as U** (AWS ruling, 15 Nov 2026): service "Amazon Mechanical Turk".
  A third-party platform that runs on AWS (Lifebit, Seven Bridges, DNAnexus, Terra, RONIN, Databricks...)
  does **NOT** count unless the authors also used AWS directly (their own AWS account, instances, buckets).
- **D** — they used or published data from the Registry of Open Data on AWS (AWS Open Data,
  a public `s3://` bucket, opendata.aws) and say they downloaded or accessed it.
- **C** — they received AWS credits or AWS support (acknowledgements). "We thank AWS for credits" is C
  even if no service is named. An **Amazon Research Award alone is NOT C** (AWS ruling, 15 Nov 2026):
  set `amazon_research_award` to true; it is C only if the text also mentions AWS credits / cloud credits.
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
| A | AWS only as an author affiliation, an employer, or AWS staff thanked (no credits, no use) |
| W | AWS was used by a cited prior work, not by the authors |

| T | AWS only through a third-party platform that runs on AWS (Lifebit, Seven Bridges, DNAnexus...), no direct use |
| G | Amazon Research Award (or another Amazon award / gift) only, no AWS credits and no use |

If there is no clear evidence of use, answer M. Mechanical Turk used by the authors is U (set `mturk` to true).
Papers by Amazon / AWS employees about their own systems or services count as **U** (AWS ruling, 15 Nov 2026),
edge_rule `amazon_authors`.

## Edge cases (rules 1, 4 and 6 and Mechanical Turk set by AWS on 15 Nov 2026; the others are our provisional rules)

1. AWS reached only through a third-party platform that runs on AWS (Lifebit, Seven Bridges, DNAnexus,
   RONIN, NAIRR Pilot, a MongoDB Atlas cluster "on AWS") → **M** reason **T** (AWS ruling). If the authors
   also used AWS directly, judge that direct use.
2. The authors publish their own data through AWS Open Data / the Public Dataset Program → **D**.
3. Acknowledgements such as "AWS for hosting the computing infrastructure" or "grant support for
   the computational infrastructure and storage" → **U,C**.
4. Papers written by Amazon / AWS employees about their own (AWS / Amazon) systems → **U**, edge_rule
   `amazon_authors` (AWS ruling). AWS only as an affiliation with no relation to the work, or AWS staff
   thanked → **M** reason **A**. AWS used only by a cited work → **M** reason **W**.
5. A list of providers inside the authors' own experimental setup ("we deployed on AWS, Azure and
   GCP") → **U**. A list of providers in background or a survey stays **M** reason **P**.
6. An Amazon Research Award alone → **M** reason **G**, `amazon_research_award` true (AWS ruling). An AWS
   education grant or AWS credits in a multi-sponsor list → **C**, confidence Medium.
7. A window tagged `references` may still prove U when it is clearly the authors' own text (e.g. a
   table caption with their EC2 setup); use it and lower confidence to Medium.

### `edge_rule` (mandatory since g02-0.4)

Say which provisional rule, if any, the decision depends on, so that strict and broad counts can be
recomputed later without re-reading: `none` (the plain definitions above are enough), `mturk`
(Mechanical Turk use), `amazon_authors` (rule 4), `third_party_platform` (rule 1, only when there is also direct use), `publishes_open_data` (rule 2), `hosting_ack` (rule 3), `list_in_setup` (rule 5),
`amazon_award_or_gift` (rule 6), `references_window` (rule 7).
A **strict** count keeps only `none`; a **broad** count keeps everything.

Also, since g02-0.4: data merely *replicated* on AWS (e.g. "SRA is mirrored on AWS") is **not** D unless the
authors say they accessed that copy; AWS used only by the people the authors studied (an interviewee, a
company in a case study) is **M** reason E.

## Confidence

`High` = explicit and unambiguous · `Medium` = reasonable but vague · `Low` = doubtful (goes to human review).

## Extra fields (fill only when the windows say so; otherwise empty, never guessed)

- `services` — normalised AWS services the authors used, separated by "; " (e.g. `Amazon EC2; Amazon S3`).
  Use `AWS (service not specified)` for U without a named service, `AWS credits / support` for C,
  `AWS Open Data (Registry of Open Data)` for D.
- `type_of_use` — one of: Benchmarks and experiments on EC2 machines · Deploying an application ·
  Language models through an API · Machine-learning training or inference · Storing and processing data ·
  AWS open data · Quantum computing · Large simulations / HPC · Genomics and imaging pipelines ·
  AI services through an API (Rekognition, Polly, Transcribe, Comprehend…) ·
  Credits or support only · Monitoring and security · AWS named without a specific service.
- `how_cited` — one of: Brief mention without detail · Description of the system architecture ·
  Hardware details in the experimental setup · Acknowledgement of credits · Named model or API call ·
  Formal reference or dataset DOI · Footnote or URL only · Code / data availability statement.
- `details` — any of: instance type, GPU / chip, region, hours, cost, open dataset name; verbatim values
  separated by "; " (e.g. `p3.2xlarge; NVIDIA V100; us-east-1; 120 GPU-hours`).
- For M papers leave `services`, `type_of_use`, `how_cited` and `details` empty.
- `evidence_mention_id` — the `mention_id` of the window that proves the decision.
- `evidence_sentence` — the single verbatim sentence that proves it (max 300 characters, copied exactly).
- `cloud`, `hpc`, `limit` — second signal (true/false): generic cloud use, HPC / supercomputer use,
  authors say they were limited by compute. Never let these change the AWS label.
- `mturk` — true if the authors used Amazon Mechanical Turk.
- `amazon_research_award` — true if the paper mentions an Amazon Research Award (or Amazon faculty / ML research award).
- `edge_rule` — see above.

## Output

Write `data/reading/results/<stem>/batch_NNNN.jsonl` (same `<stem>` and file name as the batch): exactly one JSON object per input paper, same order:

```json
{"openalex_id": "W123", "categories": "U,C", "confidence": "High", "reason_if_m": "",
 "services": "Amazon EC2; AWS credits / support", "type_of_use": "Benchmarks and experiments on EC2 machines",
 "how_cited": "Hardware details in the experimental setup", "details": "p3.2xlarge",
 "evidence_mention_id": "W123-aws-1", "evidence_sentence": "We trained all models on an AWS p3.2xlarge instance.",
 "cloud": true, "hpc": false, "limit": false, "mturk": false, "edge_rule": "none"}
```

Also write `data/reading/results/<stem>/batch_NNNN.meta.json` next to the results (one per batch, so
several readers never edit the same file):
`{"method_version": "<from the title of this file>", "model": "<exact model name, e.g. Claude Sonnet 5.5 (Kiro)>",
"date_read": "<YYYY-MM-DD>", "reader": "<first name of the person who ran it>"}`.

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
