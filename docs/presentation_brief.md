# Final presentation brief (Friday 27 Nov 2026)

12 minutes + 5 minutes of questions. What Yaz asked for: the main message in the first minute (one number with its confidence interval, one trend, one recommendation); three recommendations AWS can act on, each backed by data; 2026 treated as partial; a live demo from a number to the sentence that proves it; several of us answering questions, each able to explain the AI-assisted decisions.

Every number below comes from the repository (release v0.4, method g02-0.5) and is on the website. Source in brackets.

## The message of the first minute

> Between 2016 and 2026, **at least 32,494 research papers actually used AWS**: we read their open full text and kept the sentence that proves it. Against two blind human readers, our pipeline has a **precision of 1.00 (95 % interval 0.94-1.00) and a recall of 0.88 (0.80-0.96)**. Papers using AWS services grew **six-fold** from 2016 to 2025, while Mechanical Turk, almost half of the total, peaked in 2021. Our first recommendation: **go after medicine**, the largest pool of research where AWS is still rare.

## Slide plan (10 slides, `docs/final_presentation.pdf`; spoken text in `docs/pitch_script.md`)

| # | Time | Slide |
|---|---|---|
| 1 | 0:00-0:15 | Research Cloud Footprint (cover) |
| 2 | 0:15-1:15 | Who actually used AWS? 32,494 papers (17,106 AWS services, open data, credits + 15,388 Mechanical Turk) |
| 3 | 1:15-2:15 | Mention ≠ Use: 72,410 papers with an AWS passage, 39,916 mentions only |
| 4 | 2:15-3:45 | Method: 130,209 candidates → 88,489 open texts → 72,410 passages → 32,494 confirmed |
| 5 | 3:45-5:30 | Accuracy: precision 1.00 [0.94-1.00], recall 0.88 [0.80-0.96], 533-paper gold set |
| 6 | 5:30-7:45 | Three shifts: up the stack, generative AI, new users |
| 7 | 7:45-9:45 | Recommendations: credits onboarding (49 %), compute wall (2,273), make use citable |
| 8 | 9:45-10:25 | Mechanical Turk ruling: 59,040 works harvested, 15,388 papers added |
| 9 | 10:25-12:25 | Live demo (`docs/demo_script.md`) |
| 10 | 12:25-12:55 | Conclusion and questions |

## The three recommendations (Opportunities page, `/opportunities`)

1. **Go after medicine.** 2.5 confirmed AWS papers per 10,000 works published in 2022-2025, against 50.7 in computer science and 7.7 on average; 4.9 million medical works in four years. Action: templates ready for medical research (compliant storage, imaging and genomics pipelines, Bedrock for clinical text) and credits earmarked for medicine.
2. **Turn Amazon Research Awards into AWS use.** 1,704 papers thank an Amazon Research Award; only 186 (10.9 %) describe any use of AWS. Action: attach credits and a named solutions architect to every award, and track the papers that follow.
3. **Credits need onboarding.** 834 of the 1,698 papers that thank AWS for credits (49 %) never describe what ran on AWS, and their authors publish a later AWS paper no more often than other AWS users (38 % vs 42 %). Action: onboarding in month 1, a check-in in month 12, a standard acknowledgement sentence that names the services.

Backup recommendations if asked: make Bedrock the default for research generative AI (409 papers in 2026 so far, against 130 for SageMaker); a ready-to-use list of 3,925 leads (papers naming AWS as future work or reporting a computing limit); Mechanical Turk's decline as an opening for Bedrock (hypothesis).

## Live demo

See `docs/demo_script.md` (2 minutes, with timings and backup).

## Questions to prepare (each of us should be able to answer)

- **How do you know the AI is right?** Two humans labelled 533 papers blind, without seeing the AI answer. On the 323 papers of wave 1 the AI reading has precision 0.98 and recall 0.96 (0.90 / 0.80 even counting every human disagreement as an AI error). Wave 2 drew 210 papers across everything the pipeline decided, including what it discarded: precision 1.00, recall 0.88. Every confirmed paper keeps a sentence copied word for word from its own text, and a script rejects any answer whose sentence is not in the paper.
- **And the Mechanical Turk papers?** They were added after AWS's ruling, after the gold set; an independent AI re-read 100 at random: 89 of 92 decidable show the authors' own use (0.97). A human check is the next step.
- **Which AI decisions did you make, and why?** The AI reads the passages and answers U / D / C / M with the sentence; it follows one written method (`skills/aws-paper-reader/SKILL.md`). We chose Claude Haiku for about 95 % of the confirmed papers because on the gold set Haiku, Sonnet and Opus have the same accuracy within the intervals, at a fraction of the cost. The edge cases were decided by AWS (Mechanical Turk, platforms, Amazon authors, Research Award) and written into the method.
- **Why not count mentions?** 39,916 papers mention AWS or Mechanical Turk without using it (lists of providers, references, future work); mentions grow faster than uses.
- **What do you miss?** Papers without an open full text (32 %, reported per year, never guessed), papers that use AWS without naming it, and about 12 % of the papers that really use AWS among those with an open text (recall 0.88), mostly ones the pipeline classified as mentions.
- **Why is the total flat since 2021?** Two opposite trends: AWS services keep growing (×6 since 2016), Mechanical Turk falls after 2021.
- **Why is 2026 lower / higher?** 2026 runs to November and OpenAlex indexes recent papers late; we show it hatched, annualised as a projection.
- **Is this reproducible?** One command per step, every table rebuilt from logs; the same pipeline runs every Monday on GitHub Actions and publishes a new data release.
- **Market share against Azure / Google?** No: we only collected papers that mention AWS. 18.6 % of the papers using other AWS services also name another provider.

## Who says what (to fill in)

| Part | Speaker |
|---|---|
| 1-2 Message and question | |
| 3-4 Method and trust | |
| 5-6 Trend and changes | |
| 7 Recommendations | |
| 8 Demo | |
| 9-10 Limits and close | |
