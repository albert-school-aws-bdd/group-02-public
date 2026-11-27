# Cleaning rules and how many papers each one affected (release v0.4)

Counts from `data/papers.parquet` (130,209 candidates) and `data/duplicates.csv`, method g02-0.5. Every paper keeps its class and reason, so each row can be opened on the website or filtered in the CSV.

## 1. The valid uses of AWS (counted)

| Use | Papers | Rule |
|---|---|---|
| Ran, stored, trained, deployed or hosted something on AWS services | 15,597 | category U, with the verbatim sentence |
| Used Amazon Mechanical Turk (AWS ruling of 15 Nov 2026) | 15,388 | category U, Mechanical Turk the only AWS service |
| Used AWS open data (Registry of Open Data) | 817 | category D |
| Received AWS credits or research support | 1,698 | category C |
| **Confirmed papers** (a paper can have several uses) | **32,494** | U, D or C, sentence checked word for word |

Confidence of the confirmed papers: High 28,631, Medium 3,378, Low 485.

## 2. Mentions excluded (not counted): 39,916 papers

| Reason | Papers |
|---|---|
| Technical reference or description of a service | 7,640 |
| Used by a cited work, not by the authors | 6,972 |
| List of cloud providers | 6,305 |
| Only in the references once the passage is read | 4,420 |
| AWS as a company, market or programme | 3,966 |
| Comparison or reference price | 3,283 |
| Architecture example | 2,141 |
| Future work or recommendation | 1,775 |
| Amazon Research Award only (AWS ruling) | 1,762 |
| False positive: AWS means something else (automatic weather station, etc.) | 660 |
| AWS only as an affiliation or staff thanked | 414 |
| Only through a third-party platform that runs on AWS (AWS ruling) | 307 |
| Dataset cited but not used | 271 |

Also not counted: 3,456 papers where AWS appears only in the reference list, and 12,623 papers whose open text never names AWS or Mechanical Turk.

## 3. Duplicates

1,255 works merged: a preprint and its published version count once, under the published version (`data/duplicates.csv`).

## 4. Not verifiable (no open full text): 41,720 papers

| Reason | Papers |
|---|---|
| Download failed (bot protection, broken link; reason logged per paper) | 31,901 |
| No open full text (paywalled) | 9,492 |
| Not yet downloaded (arXiv queue stopped, Mechanical Turk pass) | 327 |

Reported as coverage, never guessed.

## 5. To review

| Flag | Papers |
|---|---|
| Confirmed with Low confidence (kept, flagged in the inventory) | 485 |
| Confirmed through an edge-case rule other than Mechanical Turk (listing in the set-up, appendix window, hosting acknowledgement, award or gift, open data publisher, Amazon authors, platform) | 1,780 |
| Strict count, no edge-case rule at all | 15,979 |

Each confirmed paper records the edge-case rule it depends on (`edge_rule`), so strict and broad counts can be recomputed without re-reading.
