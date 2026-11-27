# Final pitch: speaker script (27 Nov 2026)

Spoken text for each slide of `docs/final_presentation.pdf` (team deck, release v0.4, method g02-0.5). Same text as a formatted PDF: `docs/presentation_script_v04.pdf`. Live demo in detail: `docs/demo_script.md`. An alternative 13-slide deck with the same numbers: `docs/final_presentation_alt.pdf`.

## 1. Research Cloud Footprint

[P1] Good afternoon. We are Group 2. AWS gave us one question: who actually used AWS in ten years of research papers? Here is our answer, how we got it, and why you can trust it.

## 2. Who actually used AWS?

~1 MIN. Tens of thousands of research papers mention AWS. The harder question AWS gave us: how many actually used it? We read the papers to find out.

Our headline: between 2016 and 2026, at least 32,494 papers used AWS — ran code, stored data, trained models, used AWS open data, received credits, or, following AWS's ruling of 15 November, ran studies on Amazon Mechanical Turk. 17,106 use AWS services, open data or credits; 15,388 use Mechanical Turk. It is a floor, not an estimate: 32 % of candidate papers had no open text, and we never guess.

One trend: researchers moved from renting raw machines to building on managed services and generative AI. One recommendation we'll come to: follow credits with onboarding — half the papers that thank AWS for credits never say what ran on AWS.

And this isn't a one-off study — the whole pipeline is one command, scheduled to re-read new papers every week. Every number I give you today is one click from a verbatim sentence in a real paper. Here's how.

IF ASKED for a strict count: 15,979 papers need no edge-case rule at all (docs/cleaning_rules.md).

## 3. Mention ≠ Use

~1 MIN. A paper can list "AWS, Azure, Google Cloud" in a related-work line, cite an AWS paper, or say "in future work we could deploy on AWS" — none of that is usage.

Count keywords and you overstate reality.

Our definition is strict: use = ran, stored, trained, hosted or deployed on AWS, used AWS open data, received AWS credits, or used Mechanical Turk. A bare mention doesn't count. Of 72,410 papers with an AWS or Mechanical Turk passage in the body — each read by an AI against one written method — 39,916 were mentions only. We threw them out, each with its reason: technical references, work done by a cited paper, lists of providers, price comparisons, and 660 false positives where AWS means something else, like an automatic weather station. That discipline is the whole project.

## 4. 130,209 in. 32,494 proven.

~1 MIN 30. Four steps. Find candidates on OpenAlex, year by year — 130,209 papers, including every paper that mentions Mechanical Turk. Get the text: only legal open copies — PubMed Central, open PDFs, Unpaywall, arXiv with a 15-second delay — across our six laptops: 88,489 full texts, 68 %. We never store a PDF — only the passages around each AWS term. Extract every AWS passage with its section: 72,410 papers have one in the body. Read: an AI reads each paper against one written method — category, services, type of use, and a verbatim evidence sentence. 32,494 are real uses.

A script rejects any answer whose sentence isn't copied exactly from the paper. That's our guarantee against hallucination.

And the whole pipeline is one command per step, scheduled on GitHub Actions to run every week: new papers in, texts read, inventory and website rebuilt. (If asked: the workflow is ready but has not run yet — the organisation's free Actions minutes are used up until 1 December.)

→ Hand over to [P2].

## 5. Proven, not promised.

~1 MIN 45. A number you can't check is worthless. So we built a human gold set of 533 papers, each labelled blind by two of us — 1,066 labels, in a page that hides the AI's answer. Disagreements were settled by a third reader.

The second wave, 210 papers, was drawn across everything the pipeline decided — including what it threw away. That measures the whole pipeline: precision 1.00, 95 % interval 0.94–1.00 — every paper we count, humans count too — and recall 0.88, interval 0.80–0.96: we find almost nine real uses in ten among papers with an open text. On the first wave, the AI reading alone reaches 0.98 precision and 0.96 recall.

On the models: we didn't pick by reputation, we measured. We ran Haiku, Sonnet and Opus on the same gold set; their precision and recall are the same within the confidence intervals. So Haiku read about 95 % of the confirmed papers — three times cheaper for the same measured accuracy. Every paper records which model read it.

Honest caveat: the 15,388 Mechanical Turk papers came after the gold set. An independent AI re-read 100 of them: 0.97 agreement. A human check is the next step.

## 6. 3 shifts AWS can’t ignore

~2 MIN 15. Three shifts, Mechanical Turk set apart.

1. From renting machines to building on services. Amazon EC2 fell from 59 % of the papers using AWS services in 2016–2019 to 37 % in 2022–2025. Over the same window Lambda went from 4 % to 11 %, S3 from 13 % to 18 %, SageMaker from under 1 % to 5.5 %. Deploying an application is now the most common use, 29 %. Research is going up the stack, exactly like industry.

2. Generative AI is the fastest-growing use. Papers calling a language model on AWS, through Bedrock or Nova: 7 in 2023, 54 in 2024, 181 in 2025 — and 409 in 2026 so far, against 130 for SageMaker. We can see it only because we read the text.

3. Use is spreading. Computer science is still 62 %, but health sciences doubled, from 4 % to 9 %. By first-author country, the United States fell from 48 % to 39 %, India rose from 3 % to 8 %, Brazil from 2 % to 4 %. The next users are in new fields and new regions.

And the total: AWS-service papers grew six-fold, 478 in 2016 to 2,963 in 2025, while Mechanical Turk peaked in 2021 and halved since.

→ Hand over to [P3].

## 7. Where AWS wins next

~2 MIN. Three recommendations, each backed by a number from our data.

One — follow credits with onboarding. 1,698 papers thank AWS for credits, and 834 of them, 49 %, never say what ran on AWS. Their authors do not publish a later AWS paper more often than other AWS users: 38 % against 42 %. Ship credits with ready-made templates, a check-in after a year, and track the follow-through with this pipeline.

Two — go after the researchers who need compute but aren't on AWS yet. 2,273 papers explicitly hit a computing limit and don't use AWS. That's a ready market, sitting in the literature. And medicine: 2.5 AWS papers per 10,000 works, against 50.7 in computer science, in the field that publishes the most — the largest pool of research where AWS is still rare.

Three — make real use easy to cite. Many papers say "the cloud" without naming the service. Give researchers a standard acknowledgement sentence for credits, Bedrock and open data. It turns invisible use into measurable, citable use.

WATCH OUT: credits count as use in our definition. Say "never say what ran on AWS", not "didn't use AWS".

## 8. You rule. We re-run.

~40 S. This is a measurement AWS can own and re-run. On the 15th of November your team told us that Mechanical Turk counts as use. We went back to OpenAlex and harvested every work that mentions Mechanical Turk — 59,040 works, most of which never name AWS — downloaded them on our six laptops, read them with the same method, and released a new version of the data. 15,388 papers joined the inventory. A ruling comes in, we re-run, the inventory updates. That's the difference between a slide and a system.

IF ASKED: 327 Mechanical Turk works were left unread in the arXiv queue; they are reported, not guessed.

## 9. Don’t trust us. Click. (live demo)

~2 MIN — Léo-Paul. Everything we've claimed is one click from its proof.

1. Home: "Here is the 32,494. Every number is clickable." Click it.

2. Papers: filter 2025 and Amazon Bedrock. "From 32,000 papers to what matters to one AWS team, in two clicks."

3. Open the red-teaming paper: "Here is the verbatim sentence — target models on Amazon Bedrock — the link to the open text we read, the date, the confidence, and the model that read it." Click Share: "One link, and anyone at AWS lands on this exact evidence."

4. Opportunities: click Medicine in the fields chart. "These are the medical papers behind the 2.5 per 10,000."

5. Method: precision 1.00, recall 0.88, and the coverage warning on 2026. "The site tells you what it cannot see."

6. Cmd+K, language switch, Export, Manage: "An AWS team can get the new papers on its topic every week."

7. MCP: "And it's not just for humans: our MCP server lets Claude or ChatGPT query this inventory, and every answer still carries the sentence and the link."

BEFORE PRESENTING: tab open, paper chosen in advance, screenshots ready if the Wi-Fi drops.

## 10. Not mentioned. Used.

~30 S. We built an inventory of real AWS research use: 32,494 papers, every one traceable to a sentence, with a measured precision of 1.00. Not who mentioned AWS — who actually ran their research on it. And it is built to keep running. Thank you — we'll take your questions.
