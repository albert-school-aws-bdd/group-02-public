# Model test (9 Nov 2026)

Same skill (g02-0.4), same two batches (`batches/all/batch_0000-0001`, 80 papers), three models reading independently.
Reference: Opus (`results/all/`).

| Compared with Opus | Sonnet | Haiku |
|---|---|---|
| Same decision counted / not counted (U, D or C vs M) | 79 / 80 | 78 / 80 |
| Same categories | 79 / 80 | 78 / 80 |
| Same reason letter for M papers | about 75 / 80 overall | about 74 / 80 overall |

Disagreements on the count:
- W2338055867 ("cloud-based services are procured from Amazon Web Services on a fee for service basis"): Opus M (F), Sonnet U, Haiku U.
- W2419109537 (remote database of the authors' system on AWS): Opus U, Sonnet U, Haiku M (S).

The remaining differences are only the reason letter of mention-only papers (e.g. P vs R, X vs N).
The human gold set measures the precision of whichever model is used.
