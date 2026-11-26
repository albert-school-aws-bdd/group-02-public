# Research Cloud Footprint: what ten years of papers say about AWS (2016-2026)

*Analysis note, Group 2. Data release v0.4, method g02-0.5. Every figure comes from `docs/insights_numbers.md`, `quality/quality_report.md` and the Opportunities page of the website, all recomputed by script; every paper behind a figure can be opened on the website with its verbatim sentence.*

## What we counted

Among 130,209 candidate papers found in OpenAlex (AWS terms, plus, after AWS's ruling of 15 Nov 2026, every work that mentions Mechanical Turk), we read the 88,489 that have an open full text (68 %), had every AWS or Mechanical Turk passage read by AI following one written method, and confirmed **32,494 papers that actually used AWS**: 17,106 used other AWS services (EC2, S3, Lambda, SageMaker, Bedrock...), open data or credits, and 15,388 used Amazon Mechanical Turk as their only AWS service. Papers that only mention AWS are not counted. All counts are lower bounds: the 32 % of candidates without a readable open full text are reported, never guessed. On 323 papers labelled blind by two people each, the AI reading has a precision of 0.98 [0.94-0.99] and a recall of 0.96 [0.92-0.98]; on 210 more papers drawn across every pipeline outcome, the whole pipeline has a precision of 1.00 [0.94-1.00] and a recall of 0.88 [0.80-0.96]. The human gold set predates the Mechanical Turk pass; on 100 Mechanical Turk papers drawn at random and re-read blind by an independent AI reader (not yet by humans), 89 of the 92 decidable ones show the authors' own use (0.97, 95 % interval 0.91-0.99; `quality/mturk_spotcheck.csv`).

## The trend: two different stories

| | 2016 | 2019 | 2022 | 2025 |
|---|---|---|---|---|
| AWS services, open data, credits | 478 | 892 | 1,631 | 2,963 |
| Mechanical Turk only | 709 | 1,369 | 2,051 | 1,064 |
| All confirmed papers | 1,187 | 2,261 | 3,682 | 4,027 |

Papers using AWS services grew about **six-fold** from 2016 to 2025 (2026: 3,005 to November, a partial year). Mechanical Turk papers peaked in 2021 (2,198) and halved by 2025; our hypothesis, not tested here, is that crowd-sourced surveys and labelling are moving to other platforms (Prolific) and to language models. As a result the total has been flat since 2021, at about 3,700-4,000 papers a year, while its composition shifted from Mechanical Turk (60 % of confirmed papers in 2016-2019) to AWS services (74 % in 2025). Corrected for the share of candidates whose text we could read, the total rose from about 2,100 (2016) to 5,400 (2025); 2026 is a projection (about 5,550 once annualised). Growth in papers found is not a direct measure of use: the candidate pool also grew and the share of readable texts rose from 58 % to 74 %.

## Three findings (AWS services, Mechanical Turk set apart)

**1. From renting machines to building on services.** In 2016-2019, 59 % of the papers using AWS services named Amazon EC2; in 2022-2025, 37 %. Over the same periods AWS Lambda rose from 4 % to 11 %, Amazon S3 from 13 % to 18 % and Amazon SageMaker from 0.6 % to 5.5 %. Deploying an application (serverless, containers, databases, AI APIs) is now the most common use (29 %), ahead of EC2 benchmarks (23 %).

**2. Generative AI is the fastest-growing use.** Papers using language models on AWS (through Bedrock or Nova, whichever model they call: Claude, Llama, Mistral...) went from 7 in 2023 to 54 in 2024 and 181 in 2025, level with SageMaker (178), then 409 in 2026 so far, against 130 for SageMaker. 509 of the 651 are in computer science: other fields have barely started.

**3. Use is spreading, unevenly.** Computer science accounts for 62 % of the papers using AWS services, but health sciences doubled their share, from 4 % (2016-2019) to 9 % (2022-2025). Among papers with a known first-author country, the United States fell from 48 % to 39 % while India rose from 3 % to 8 % and Brazil from 2 % to 4 %. Mechanical Turk is a different population: 47 % of its papers are in the social sciences (psychology, marketing, behavioural economics).

Two side observations. Half of the 1,698 papers that thank AWS for credits (834) never describe what ran on AWS. 18.6 % of the papers using other AWS services also name another provider in the same passages (Microsoft Azure 2,426, Google Cloud 2,181); this is not a market share, since we only collected papers that mention AWS.

## Recommendations (details and charts: Opportunities page of the website)

1. **Go after medicine.** Medicine counts 2.5 confirmed AWS papers per 10,000 works published in 2022-2025, against 50.7 in computer science and 7.7 on average across fields, although its rate doubled since 2016-2019. Templates ready for medical research (compliant storage, imaging and genomics pipelines, Bedrock for clinical text) and credits earmarked for medicine would reach the largest pool of non-users (4.9 million works in four years).
2. **Turn Amazon Research Awards into AWS use.** 1,704 papers thank an Amazon Research Award; only 186 (10.9 %) describe any use of AWS. Attaching credits and a named solutions architect to every award, and tracking the papers that follow, would convert teams Amazon already funds.
3. **Pair credits with onboarding.** 834 of the 1,698 papers that thank AWS for credits (49 %) never describe what ran on AWS, and their authors publish a later AWS paper no more often than other AWS users (38 % vs 42 %). Onboarding in month 1, a check-in in month 12 and a standard acknowledgement sentence that names the services would make credits create lasting, visible use.
4. **Keep this measurement running.** The pipeline runs every Monday on GitHub Actions (new OpenAlex works, open texts, AI reading, new data release) and sends theme alerts to AWS teams. Mechanical Turk's decline is the kind of shift it makes visible early; if researchers are leaving it for language models, they are natural Bedrock users.

*Limits: only open full texts are read (32 % of candidates could not be classified; they are reported, never guessed); 327 Mechanical Turk works were left unread in the arXiv queue (`docs/mturk_addendum.md`); 2026 is partial; field and country rates are lower bounds.*
