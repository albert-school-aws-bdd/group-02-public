# Research Cloud Footprint: what ten years of papers say about AWS (2016-2026)

*Analysis note, Group 2. Data release v0.3, method g02-0.5. Every figure comes from `docs/insights_numbers.md` and `quality/quality_report.md`, both recomputed by script; every paper behind a figure can be opened on the website with its verbatim sentence.*

## What we counted

Among 72,863 candidate papers found in OpenAlex, we read the 52,341 that have an open full text (72 %), had all 46,633 with an AWS passage in the body read by AI following one written method, and confirmed **17,201 papers that actually used AWS** (15,416 without relying on any edge-case rule): 15,696 ran, stored or deployed something on AWS, 811 used AWS open data and 1,677 received AWS credits or support. 29,432 papers only mention AWS (a list of providers, a reference, future work...) and are not counted. All counts are lower bounds: the 28 % of candidates without a readable open full text are reported, never guessed. On 323 papers labelled blind by two people each, the AI reading step has a precision of 0.98 and a recall of 0.96 on "counted or not" (disagreements between the two humans settled by a third team member, with an independent AI reading reaching the same decisions; 0.90 / 0.80 in the most conservative reading).

## The trend

| | 2016 | 2019 | 2022 | 2025 |
|---|---|---|---|---|
| Confirmed papers | 483 | 901 | 1,650 | 2,959 |
| Confirmed papers per open full text read | 34 % | 36 % | 36 % | 29 % |

The number of confirmed papers grew about six-fold from 2016 to 2025 (2026: 3,003 papers to 9 November, a partial year, about 4,370 once annualised; a projection). Corrected for the share of candidates whose text we could read, the growth is 818 to 3,862, still close to five-fold. This is growth in papers found and read, not a direct measure of use: the candidate pool also grew 5.5-fold and the share of open full texts we could read rose from 59 % to 77 %. The rate is more telling: confirmed papers per full text read rose to 38 % in 2020-2021, then fell to 29 % in 2024-2025. Our hypothesis is that AWS is cited more and more often without being used (lists of providers, related work), so counting mentions would overstate use; this is why we count uses.

## Three findings

**1. From renting machines to building on services.** In 2016-2019, 58 % of confirmed papers named Amazon EC2; in 2022-2025, 37 %. Over the same periods AWS Lambda rose from 4 % to 10 %, Amazon S3 from 13 % to 18 % and Amazon SageMaker from 0.6 % to 5 %. Deploying an application (serverless, containers, databases, AI APIs) is now the most common use (28 % of confirmed papers), ahead of EC2 benchmarks and of storing and processing data (15 %).

**2. Generative AI is the fastest-growing named service.** Papers calling a model through Amazon Bedrock went from 6 in 2023 to 50 in 2024 and 155 in 2025 (SageMaker was still ahead in 2025 with 178), then 351 in 2026 to 9 November, already more than SageMaker (130). Language models reached through an API are 3 % of confirmed papers; machine-learning training or inference, 11 %.

**3. Use is spreading, unevenly.** Computer science alone accounts for 62 % of confirmed papers (10,615), but health sciences doubled their share, from 4 % (2016-2019) to 9 % (2022-2025), while life sciences fell from 11 % to 8 %. Among the 75 % of papers with a known first-author country, the United States fell from 49 % to 39 % while India more than doubled, from 3 % to 8 %, and Brazil rose from 2 % to 4 %. AWS open data is reused by 811 papers, led by NOAA satellites (55) and elevation tiles (51); this category is rare in the gold set, so its accuracy is not well measured (precision 0.75, 95 % interval 0.30-0.95).

Two side observations. Among the 1,677 papers that thank AWS for credits or support, half (50 %) also report using AWS in the paper itself. And at least 18 % of confirmed papers name another provider in the same passages (Microsoft Azure 2,431, Google Cloud 2,184); this is not a market share, since we only collected papers that mention AWS.

## Vision 2030 (illustrative)

If confirmed papers keep growing as in 2016-2025 (about 1.8 times every three years), they could reach about 8,000 per year by 2030 (2,959 × 1.8^(5/3)); this assumes the same search, the same share of open texts and the same reading rules. The mix should keep shifting from infrastructure (EC2) to managed services and generative AI (Bedrock, SageMaker), from computer science towards health and social sciences, and from the United States towards India and Brazil. Measuring it will get harder: cloud and AI services are often used without being named, and mentions grow faster than uses, so counting from text needs a reading step like ours, not keyword counts.

## Recommendations (details and charts: Opportunities page of the website)

1. **Go after medicine and the social sciences.** Medicine counts 1.4 confirmed AWS papers per 10,000 works published in 2022-2025 (computer science 34.6, all-field average 4.2), although its rate grew ×4.7 since 2016-2019; the social sciences follow the same pattern. Templates ready for medical research (compliant storage, imaging and genomics pipelines, Bedrock for clinical text) and credits earmarked for these fields would reach the largest pools of non-users.
2. **Turn Amazon Research Awards into AWS use.** 1,691 papers thank an Amazon Research Award; only 174 (10.3 %) describe any use of AWS. Attaching credits and a named solutions architect to every award, and tracking the papers that follow, would convert teams Amazon already funds.
3. **Pair credits with onboarding.** Of 1,677 papers that thank AWS for credits, 832 (49.6 %) never describe what ran on AWS, and their authors publish a later AWS paper no more often than other AWS users (28.4 % vs 27.0 %). Onboarding in month 1, a check-in in month 12 and a standard acknowledgement sentence that names the services would make credits create lasting, visible use.
4. **Keep this measurement running.** The pipeline now runs every Monday (GitHub Actions: new OpenAlex works, open texts, AI reading, new data release) and sends theme alerts to AWS teams; adding paywalled texts through publisher agreements would close the largest remaining gap.

*Limits: only open full texts are read (28 % of candidates could not be classified; they are reported, never guessed); this release excludes Mechanical Turk papers that do not mention AWS (being added: 10,258 more confirmed papers from the four slices read so far, `docs/mturk_addendum.md`); 2026 is partial; a second gold-set wave of 210 papers across every pipeline outcome puts the whole pipeline at precision 1.00 [0.94-1.00] and recall 0.88 [0.80-0.96] among papers with an open text: about one counted paper in eight is missed, mostly among papers the pipeline classified as mentioning AWS without using it.*
