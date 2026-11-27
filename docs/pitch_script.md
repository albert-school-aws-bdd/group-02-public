# Final pitch: speaker script (27 Nov 2026)

Spoken text for each slide of `docs/final_presentation.pdf` (release v0.4, method g02-0.5). About 11 minutes including the 2-minute live demo (`docs/demo_script.md`).

## 1. Cover

[0:00–0:50] Good afternoon. Our question was simple: how many research papers actually used AWS? Not mentioned it — used it. Our answer: between 2016 and 2026, at least 32,494 papers. And for each one we kept the exact sentence from the paper that proves it, with a link and the date we read it.

Can you trust that number? We checked it against two people reading blind: precision 1.00, with a 95 % interval from 0.94 to 1.00, and a recall of 0.88. So when we say a paper used AWS, it did; and we find almost nine in ten of the real uses among the papers we can read.

One trend: papers using AWS services grew six-fold, from 478 in 2016 to 2,963 in 2025. One recommendation: go after medicine, the largest pool of research where AWS is still rare. (The drawing on the right: one layer per year, each as thick as the papers that used AWS that year.)

## 2. We counted uses, not mentions.

[0:50–1:40] Why is this hard? Because "AWS" appears in a lot of papers that never used it. We started from 130,209 candidates in OpenAlex: every paper with an AWS term, plus — after AWS ruled that Mechanical Turk counts — every paper that mentions Mechanical Turk. We could legally read the open full text of 88,489 of them, 68 %. 72,410 had an AWS passage in the body, and every one of those was read by AI. Only 32,494 describe an actual use: 17,106 with AWS services, open data or credits, and 15,388 with Mechanical Turk.

The 39,916 others only mention AWS — in a list of providers, a citation, a price comparison, or "future work". If you count mentions, you more than double the answer. That is the whole point of the project.

## 3. From one year of papers to eleven.

[1:40–2:20] Compared with the pilot: the pilot had 839 papers, for 2026 only, and 32 % had no country. We cover eleven years, 2016 to 2026, with 32,494 confirmed papers, and only 17 % of them miss the first author's country. We added Mechanical Turk after AWS's ruling, a human gold set to measure accuracy, and for every paper the sentence, the link and the date we read it.

On the right, coverage per year: the share of candidates whose open text we could read goes from 58 % for 2016 to 77 % for 2026 (in orange: a partial year). We never guess the rest: it is reported as coverage, year by year, and every count is a lower bound.

## 4. One pipeline, one command per step.

[2:20–3:10] The pipeline has six steps, each one a single command. One: find candidates in OpenAlex with full-text search, year by year. Two: fetch only legal open copies — PubMed Central, Unpaywall, publishers, arXiv, Semantic Scholar, CORE — respecting robots.txt. We split the downloads across our six computers. Three: cut a passage of about 350 characters around each AWS term, and note whether it is in the body or the references. Four: AI reads every passage following one written, versioned method. Five: a script rejects any answer whose evidence sentence is not copied word for word from the paper. Six: we publish the tables, the website and an MCP server, as a versioned data release.

Two traps. Sources: OpenAlex leaves fields and countries empty for some papers, and 31,901 downloads failed — each logged with its reason. Search words: "AWS" is also an automatic weather station or the American Welding Society, and S3 or Lambda are everyday words. So we search exact phrases and keep a list of false friends. The whole pipeline is scheduled to rerun every Monday on GitHub Actions.

## 5. Every rule has a count.

[3:10–3:55] Every cleaning rule has a count, and every paper keeps its class and its reason, so you can open any of them. On the left, what we count: 15,597 papers ran or stored something on AWS services, 15,388 used Mechanical Turk, 817 used AWS open data and 1,698 received AWS credits — 32,494 papers in all, since a paper can have several uses. We also merged 1,255 duplicates, a preprint and its published version, and 41,720 papers could not be verified because no open text was available: we report them, we never guess.

In the middle, the 39,916 mentions we excluded, with the reason for each: technical references, work done by a cited paper, lists of providers, and so on.

And one real false positive: a 2016 glaciology paper, "The setup consisted of one Automatic Weather Station (AWS)". AWS means a weather station here — 660 papers like this one were caught and set aside.

## 6. Two people, blind, on 533 papers.

[3:55–4:45] How do we know it is right? Two of us labelled each of 533 papers, blind, in a page that hides the AI's answer — 1,066 labels, in rotating pairs, with a kappa of 0.71; disagreements were settled by a third person.

The second wave drew 210 papers across everything the pipeline decided, including what it threw away. That measures the whole pipeline: precision 1.00 — every paper we count, humans count too — and recall 0.88: we find about 88 % of the real uses among papers with an open text.

By category, on the first 323 papers: 0.97 and 0.95 for direct use, 0.96 and 1.00 for credits. Open data is too rare in the sample to measure. One honest caveat: the Mechanical Turk papers came after the gold set; an independent AI re-read 100 of them and agreed on 0.97. A human check is the next step.

## 7. AI reads, rules decide, humans check.

[4:45–5:30] How did we use AI? Three ways. First, Claude Haiku read the AWS passages of 72,410 papers, following one written method — the same method for every paper. On our gold set, Haiku, Sonnet and Opus have the same accuracy within the intervals, and Haiku is about three times cheaper, so it did the bulk.

Second, rules keep it honest. Here is a real example from our data: a 2025 red-teaming paper, "target models on Amazon Bedrock" — classified as a use of Amazon Bedrock, and the sentence is found word for word in the paper. If the AI quotes something that is not in the paper, the answer is rejected.

Third, we used Claude as a coding assistant to build the pipeline and the website, and we reviewed it.

And where it went wrong: it counted a few papers that only reused a dataset other people had collected on Mechanical Turk — 3 out of 92 in our spot-check — and it read some real uses as mere mentions: 4 of the 60 "mentions" we sampled were actually uses. That is exactly why our recall is 0.88 and not 1, and we publish it.

## 8. Two stories behind a flat total.

[5:30–6:20] Now the findings. The total looks flat since 2021, at around 3,700 to 4,000 papers a year — but it hides two opposite stories. In orange, papers using AWS services, open data or credits: they grew six-fold, from 478 in 2016 to 2,963 in 2025. In blue, Mechanical Turk: it peaked in 2021 with 2,198 papers and halved by 2025. Our hypothesis, not tested here, is that surveys and labelling are moving to other platforms and to language models.

So the composition changed: in 2025, 74 % of confirmed papers use AWS services, against 40 % in 2016–2019. And inside AWS services, research moved from renting machines to building on services: EC2 went from 59 % of these papers to 37 %, while Lambda and SageMaker grew. 2026 is shown faded: it only runs to November.

## 9. Medicine publishes the most, and uses AWS the least.

[6:20–7:00] First finding and first recommendation. We divided confirmed AWS papers by all the works each field published, using OpenAlex totals. Computer science: 50.7 AWS papers per 10,000 works. The average across fields: 7.7. Medicine: 2.5 — although medicine published 4.9 million works in those four years, more than any other field. Its rate did double since 2016–2019, so the interest is there.

Our recommendation: go after medicine. Ready-made templates for medical research — compliant storage, imaging and genomics pipelines, Bedrock for clinical text — and credits earmarked for medical teams. It is the largest pool of research where AWS is still rare.

## 10. Amazon’s own funding rarely shows up as AWS use.

[7:00–7:50] Findings two and three are about money Amazon already spends. 1,704 papers thank an Amazon Research Award — but only 186 of them, 10.9 %, describe any use of AWS. Recommendation two: attach credits and a named solutions architect to every award, and track the papers that follow. Amazon is already funding these teams; it should turn that into usage.

Credits: 1,698 papers thank AWS for credits, and half of them, 834, never say what ran on AWS. And their authors do not publish a later AWS paper more often than other AWS users: 38 % against 42 %. Recommendation three: pair credits with onboarding — a session in month one, a check-in in month twelve, and a standard acknowledgement sentence that names the services, so the use becomes visible.

## 11. Demo

[7:50–9:50] Léo-Paul — live demo, 2 minutes. See the demo path we prepared. If the Wi-Fi fails, use the backup screenshots.

## 12. Research in 2030, and what our data cannot say.

[9:50–10:50] Looking ahead. The fastest-growing use in our data is generative AI on AWS: 7 papers in 2023, 54 in 2024, 181 in 2025 and already 409 in 2026. Our view for 2030 — an expectation, not a measurement — is that researchers will call managed AI services rather than rent machines; EC2 already fell from 59 % to 37 % of AWS-service papers. Today, 509 of these 651 papers are in computer science; medicine and the social sciences are next.

What our data cannot say: we only read open full texts, so 32 % of candidates are unread, reported year by year. 2026 is partial. A paper that uses AWS without naming it is invisible to us. The Mechanical Turk papers were checked by AI, not yet by humans, and 327 works were left unread. And this is not a market share: we only collected papers that mention AWS.

Ethics: legal open copies only, robots.txt respected, no PDF or full text stored — only short passages, links and dates — author data only as published, and API keys kept in secrets, never in the code.

## 13. Close

[10:50–11:10] To sum up: 32,494 papers that actually used AWS, each one with the sentence that proves it, a measured accuracy, and a pipeline built to keep counting every week. Three recommendations: go after medicine, turn Research Awards into use, and pair credits with onboarding. Thank you — we are happy to take your questions.
