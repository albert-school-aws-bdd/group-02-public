# Research Cloud Footprint: what ten years of papers say about AWS (2016-2026)

*Analysis note, Group 2 (2 pages). Data release v0.3, method g02-0.5. Every figure comes from `docs/insights_numbers.md` and `quality/quality_report.md`, both recomputed by script; every paper behind a figure can be opened on the website with its verbatim sentence.*

## What we counted

Among 72,863 candidate papers found in OpenAlex, we read the 52,341 that have an open full text (72 %), had every one of the 46,633 with an AWS passage in the body read by AI following one written method, and confirmed **17,738 papers that actually used AWS**: 15,949 ran, stored or deployed something on AWS, 810 used AWS open data and 2,029 received AWS credits or support. 28,895 papers only mention AWS (a list of providers, a reference, future work...) and are not counted. Checked against 323 papers labelled blind by two people each, the AI reading has a precision of 0.98 and a recall of 0.96 on "counted or not".

## The trend

| | 2016 | 2019 | 2022 | 2025 |
|---|---|---|---|---|
| Confirmed papers | 497 | 934 | 1,702 | 3,036 |
| Share of the full texts read that confirm use | 35 % | 37 % | 37 % | 30 % |

Confirmed papers grew about six-fold between 2016 and 2025 (2026 already has 3,088 papers to 9 November, a partial year). The share of papers mentioning AWS that really used it rose to about 40 % in 2020-2021, then fell to 30 % in 2024-2025: AWS is cited more and more often as background (lists of providers, related work, LLM context) without being used, so the raw number of mentions overstates real use. This is why we count uses, not mentions.

## Three findings

**1. From renting machines to building on services.** In 2016-2019, 56 % of confirmed papers named Amazon EC2; in 2022-2025, 36 %. Over the same periods AWS Lambda rose from 4 % to 10 %, Amazon S3 from 13 % to 17 % and Amazon SageMaker from 0.6 % to 5 %. Researchers moved from renting virtual machines for benchmarks to deploying applications (27 % of confirmed papers: serverless, containers, databases, AI APIs) and storing and processing data (15 %).

**2. Generative AI is the fastest-growing use.** Papers calling a model through Amazon Bedrock went from 6 in 2023 to 50 in 2024, 155 in 2025 and 351 in 2026 to November, already more than Amazon SageMaker (131 in 2026). Language models reached through an API are now 3 % of all confirmed uses and rising; machine-learning training or inference in total is 11 %.

**3. Use is spreading beyond computer science and beyond the United States, but unevenly.** Computer science still dominates (74 % of confirmed papers are in the physical sciences domain, which includes it), but health sciences doubled their share, from 5 % (2016-2019) to 9 % (2022-2025). The United States' share of first authors fell from 50 % to 40 % while India's more than doubled, from 3 % to 7 %; the United Kingdom stays near 6-7 %. AWS open data is a quiet success: 810 papers reuse datasets from the Registry of Open Data, led by NOAA satellites and radar, elevation tiles, Sentinel-2 and Landsat imagery, the Cell Painting Gallery and the Human Connectome Project.

Two side observations. Credits are a door, not a habit: among the 2,029 papers that thank AWS for credits or support, 45 % also report using AWS in the paper itself. And research is multi-cloud: 18 % of confirmed papers name another provider in the same passages (Microsoft Azure 2,450, Google Cloud 2,205), which is not a market share, since we only collected papers that mention AWS.

## Vision 2030

If the 2016-2025 growth continues (confirmed papers about doubled every three years), research papers that actually use AWS would number around 8,000 to 10,000 per year by 2030. The mix will keep shifting from infrastructure (EC2) to managed services and generative AI (Bedrock, SageMaker), from computer science to health, life and social sciences, and from the United States to Asia and Latin America. Measuring this will get harder: AI tools and cloud services are increasingly used without being named, and mentions grow faster than uses, so counting from text needs a reading step like ours, not keyword counts.

## Recommendations

1. **Make use easy to cite.** Give researchers a standard acknowledgement sentence and a "cite AWS / cite this dataset" snippet for credits, Bedrock and open data; today many papers say "the cloud" without naming the service, which hides real use.
2. **Follow credits with onboarding.** Fewer than half of the papers that received credits report using AWS in the same paper: pair credits with templates for the common research workloads (pipelines, GPU training, model APIs) and track the papers that follow.
3. **Invest where growth is.** Health and life sciences, India and Latin America, and generative AI through Bedrock are the fastest-growing segments; research programmes, open datasets and region-specific support there would have the most effect.
4. **Keep this measurement running.** The pipeline (OpenAlex + open full texts + AI reading checked by a human gold set) can be re-run every quarter; adding Mechanical Turk papers that do not mention AWS (56,542 in OpenAlex) and paywalled texts through publisher agreements would close the two largest gaps.

*Limits: only open full texts are read (28 % of candidates could not be classified and are reported, never guessed); 2026 is partial; the gold set (323 papers, double-labelled) is smaller than the ~500 the kit suggests; Mechanical Turk papers that do not mention AWS are not in the inventory (AWS's ruling arrived on the deadline day).*
