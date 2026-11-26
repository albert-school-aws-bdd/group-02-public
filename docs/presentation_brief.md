# Final presentation brief (Friday 27 Nov 2026)

12 minutes + 5 minutes of questions. What Yaz asked for: the main message in the first minute (one number with its confidence interval, one trend, one recommendation); three recommendations AWS can act on, each backed by data; 2026 treated as partial; a live demo from a number to the sentence that proves it; several of us answering questions, each able to explain the AI-assisted decisions.

Every number below comes from the repository (release v0.3, method g02-0.5) and is on the website. Source in brackets.

## The message of the first minute

> Between 2016 and 2026, **at least 17,201 research papers actually used AWS**: we read their open full text and kept the sentence that proves it. Our AI reading agrees with two human readers with a **precision of 0.98 (95 % interval 0.94-0.99) and a recall of 0.96 (0.92-0.98)**. Use grew about **six-fold** from 2016 to 2025, and it is moving from renting machines to generative AI. Our first recommendation: **go after medicine and the social sciences**, the largest fields where AWS is still rare.

## Slide plan (about 10 slides)

| # | Time | Slide | Content and source |
|---|---|---|---|
| 1 | 0:00-1:00 | The answer | The message above. 17,201 confirmed papers, precision 0.98 [0.94-0.99], recall 0.96 [0.92-0.98] (`quality/quality_report.md`). |
| 2 | 1:00-2:00 | The question and why counting mentions is wrong | 72,863 candidates, 46,633 with an AWS passage read by AI, only 17,201 actual uses; 29,432 papers only mention AWS (`README.md`). |
| 3 | 2:00-3:30 | How we did it, in one picture | OpenAlex search -> legal open full texts (72 % read) -> passages around AWS terms -> AI reading with one written method -> verbatim check -> human gold set. Same pipeline runs every Monday (GitHub Actions). |
| 4 | 3:30-4:30 | Can you trust it? | Gold set: 323 papers, 2 blind human labels each (646 labels), kappa 0.71; 47 disagreements settled by a third reader. Precision / recall with intervals, and the conservative reading (0.90 / 0.80). Wave 2 (210 more papers across every pipeline outcome, 420 labels) measures the whole pipeline: precision 1.00 [0.94-1.00], recall 0.88 [0.80-0.96] among papers with an open text. Total gold set: 533 papers. |
| 5 | 4:30-6:00 | The trend, with 2026 partial | 483 (2016) -> 2,959 (2025). Corrected for the share of texts we could read: 818 -> 3,862. 2026: 3,003 to 9 November, about 4,370 annualised, shown hatched as a projection (`docs/insights_numbers.md`). |
| 6 | 6:00-7:00 | What changed | EC2 named in 58 % of papers in 2016-2019, 37 % in 2022-2025; Lambda 4 % -> 10 %, SageMaker 0.6 % -> 5 %; generative AI on AWS 53 (2024) -> 176 (2025) -> 408 (2026 so far) (`docs/analysis_note.md`, Opportunities page). |
| 7 | 7:00-9:30 | Three recommendations | See below. One slide, three blocks, each with its number. |
| 8 | 9:30-11:00 | Live demo | See below. |
| 9 | 11:00-11:40 | Limits | Open texts only (28 % of candidates unread, reported, never guessed); 2026 partial; Mechanical Turk pass in progress (`docs/mturk_addendum.md`); field and country rates are lower bounds. |
| 10 | 11:40-12:00 | Thank you | Website, MCP server, repository. |

## The three recommendations (Opportunities page, `/opportunities`)

1. **Go after medicine and the social sciences.** Medicine: 1.4 confirmed AWS papers per 10,000 works published in 2022-2025, against 34.6 in computer science and an all-field average of 4.2; its rate grew ×4.7 since 2016-2019. Action: templates ready for medical research (compliant storage, imaging and genomics pipelines, Bedrock for clinical text) and credits earmarked for these fields.
2. **Turn Amazon Research Awards into AWS use.** 1,691 papers thank an Amazon Research Award; only 174 (10.3 %) describe any use of AWS. Action: attach credits and a named solutions architect to every award, and track the papers that follow.
3. **Credits need onboarding.** Of 1,677 papers that thank AWS for credits, 832 (49.6 %) never describe what ran on AWS, and their authors publish a later AWS paper no more often than other AWS users (28.4 % vs 27.0 %). Action: onboarding in month 1, a check-in in month 12, a standard acknowledgement sentence that names the services.

Backup recommendations if asked: make Bedrock the default for research generative AI (408 papers in 2026 so far, more than SageMaker's 130); a ready-to-use list of 3,227 leads (papers naming AWS as future work or reporting a computing limit).

## Live demo (90 seconds, rehearse it)

1. Home page: the 17,201 number. Click it -> the list of papers.
2. Open one paper: the verbatim sentence, the link to the text we read, the date read. Open the link: the sentence is in the paper.
3. Opportunities page: click "Medicine" in the fields chart -> the medicine papers behind the 1.4.
4. Optional: in Claude or ChatGPT connected to our MCP server, ask "How many papers used Amazon Bedrock in 2025? Quote the evidence." It answers with sentences and links.

Have a backup: screenshots of each step in case the Wi-Fi fails.

## Questions to prepare (each of us should be able to answer)

- **How do you know the AI is right?** Two humans labelled 323 papers blind, without seeing the AI answer; we compare. Precision 0.98, recall 0.96; even counting every human disagreement as an AI error: 0.90 / 0.80. Every confirmed paper keeps a sentence copied word for word from its own text, and a script rejects any answer whose sentence is not in the paper.
- **Which AI decisions did you make, and why?** The AI reads the passages and answers U / D / C / M with the sentence; it follows one written method (`skills/aws-paper-reader/SKILL.md`). We chose Claude Haiku for 90 % of the reading because on the gold set Haiku, Sonnet and Opus have the same accuracy within the intervals, at a fraction of the cost. The edge cases were decided by AWS (Mechanical Turk, platforms, Amazon authors, Research Award) and written into the method.
- **Why not count mentions?** 29,432 papers mention AWS without using it (lists of providers, references, future work); mentions grow faster than uses.
- **What do you miss?** Papers without an open full text (28 %, reported per year, never guessed), papers that use AWS without naming it, and, in this release, Mechanical Turk papers that never mention AWS (pass in progress: 10,258 more confirmed papers from four of six slices so far).
- **Why is 2026 lower / higher?** 2026 runs to 9 November and OpenAlex indexes recent papers late; we show it hatched, annualised as a projection.
- **Is this reproducible?** One command per step, every table rebuilt from logs; the same pipeline runs every Monday on GitHub Actions and publishes a new data release.
- **Market share against Azure / Google?** No: we only collected papers that mention AWS. 18 % of confirmed papers also name another provider.

## Who says what (to fill in)

| Part | Speaker |
|---|---|
| 1-2 Message and question | |
| 3-4 Method and trust | |
| 5-6 Trend and changes | |
| 7 Recommendations | |
| 8 Demo | |
| 9-10 Limits and close | |
