# Research Cloud Footprint: what ten years of papers say about AWS (2016-2026)

*Analysis note, Group 2. Data release v0.3, method g02-0.5. Every figure comes from `docs/insights_numbers.md` and `quality/quality_report.md`, both recomputed by script; every paper behind a figure can be opened on the website with its verbatim sentence.*

## What we counted

Among 72,863 candidate papers found in OpenAlex, we read the 52,341 that have an open full text (72 %), had all 46,633 with an AWS passage in the body read by AI following one written method, and confirmed **17,201 papers that actually used AWS** (15,416 without relying on any edge-case rule): 15,696 ran, stored or deployed something on AWS, 811 used AWS open data and 1,677 received AWS credits or support. 29,432 papers only mention AWS (a list of providers, a reference, future work...) and are not counted. All counts are lower bounds: the 28 % of candidates without a readable open full text are reported, never guessed. On 323 papers labelled blind by two people each, the AI reading step has a precision of 0.98 and a recall of 0.96 on "counted or not" (disagreements between the two humans settled by a third team member, with an independent AI reading reaching the same decisions; 0.90 / 0.80 in the most conservative reading).

## The trend

| | 2016 | 2019 | 2022 | 2025 |
|---|---|---|---|---|
| Confirmed papers | 483 | 901 | 1,650 | 2,959 |
| Confirmed papers per open full text read | 34 % | 36 % | 36 % | 29 % |

The number of confirmed papers grew about six-fold from 2016 to 2025 (2026: 3,003 papers to 9 November, a partial year). This is growth in papers found and read, not a direct measure of use: the candidate pool also grew 5.5-fold and the share of open full texts we could read rose from 59 % to 77 %. The rate is more telling: confirmed papers per full text read rose to 38 % in 2020-2021, then fell to 29 % in 2024-2025. Our hypothesis is that AWS is cited more and more often without being used (lists of providers, related work), so counting mentions would overstate use; this is why we count uses.

## Three findings

**1. From renting machines to building on services.** In 2016-2019, 58 % of confirmed papers named Amazon EC2; in 2022-2025, 37 %. Over the same periods AWS Lambda rose from 4 % to 10 %, Amazon S3 from 13 % to 18 % and Amazon SageMaker from 0.6 % to 5 %. Deploying an application (serverless, containers, databases, AI APIs) is now the most common use (28 % of confirmed papers), ahead of EC2 benchmarks and of storing and processing data (15 %).

**2. Generative AI is the fastest-growing named service.** Papers calling a model through Amazon Bedrock went from 6 in 2023 to 50 in 2024 and 155 in 2025 (SageMaker was still ahead in 2025 with 178), then 351 in 2026 to 9 November, already more than SageMaker (130). Language models reached through an API are 3 % of confirmed papers; machine-learning training or inference, 11 %.

**3. Use is spreading, unevenly.** Computer science alone accounts for 62 % of confirmed papers (10,615), but health sciences doubled their share, from 4 % (2016-2019) to 9 % (2022-2025), while life sciences fell from 11 % to 8 %. Among the 75 % of papers with a known first-author country, the United States fell from 49 % to 39 % while India more than doubled, from 3 % to 8 %, and Brazil rose from 2 % to 4 %. AWS open data is reused by 811 papers, led by NOAA satellites (55) and elevation tiles (51); this category is rare in the gold set, so its accuracy is not well measured (precision 0.75, 95 % interval 0.30-0.95).

Two side observations. Among the 1,677 papers that thank AWS for credits or support, half (50 %) also report using AWS in the paper itself. And at least 18 % of confirmed papers name another provider in the same passages (Microsoft Azure 2,431, Google Cloud 2,184); this is not a market share, since we only collected papers that mention AWS.

## Vision 2030 (illustrative)

If confirmed papers keep growing as in 2016-2025 (about 1.8 times every three years), they could reach about 8,000 per year by 2030 (2,959 × 1.8^(5/3)); this assumes the same search, the same share of open texts and the same reading rules. The mix should keep shifting from infrastructure (EC2) to managed services and generative AI (Bedrock, SageMaker), from computer science towards health and social sciences, and from the United States towards India and Brazil. Measuring it will get harder: cloud and AI services are often used without being named, and mentions grow faster than uses, so counting from text needs a reading step like ours, not keyword counts.

## Recommendations

1. **Make use easy to cite.** Give researchers a standard acknowledgement sentence and a "cite AWS / cite this dataset" snippet for credits, Bedrock and open data; many papers say "the cloud" without naming the service, which hides real use.
2. **Follow credits with onboarding.** Only half of the papers that received credits report using AWS in the same paper: credits could come with ready-made templates for common research workloads (pipelines, GPU training, model APIs), and the papers that follow could be tracked with this pipeline.
3. **Invest where use grows.** Health sciences, India and Brazil, and generative AI through Bedrock are the fastest-growing segments in our data; research programmes, open datasets and regional support there would reach the most new users.
4. **Keep this measurement running.** The pipeline (OpenAlex + open full texts + AI reading checked by a human gold set) can be re-run every quarter; adding Mechanical Turk papers that do not mention AWS (56,542 in OpenAlex, which AWS's ruling arrived too late for us to add) and paywalled texts through publisher agreements would close the two largest gaps.

*Limits: only open full texts are read (28 % of candidates could not be classified; they are reported, never guessed); counts exclude Mechanical Turk papers that do not mention AWS; 2026 is partial; the gold set (323 papers, double-labelled) is smaller than the ~500 the kit suggests and measures the reading step only.*
