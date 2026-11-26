# Mechanical Turk pass (release v0.4)

AWS ruled on 15 Nov 2026 that Amazon Mechanical Turk counts as AWS use. On 21 Nov we harvested from OpenAlex every work of 2016-2026 that mentions Mechanical Turk: 59,040 works, of which 58,202 were not already among our AWS candidates. After merging preprints with their published versions, 57,348 new candidates joined the inventory. They were split into six slices, downloaded on the team's computers with the same rules (legal open texts only, robots.txt, no text stored), and their Mechanical Turk passages were read by AI with the same method (g02-0.5, verbatim check).

| Slice | Works processed | Open texts read | Left in the arXiv queue |
|---|---|---|---|
| slice1of6 | 9,868 | 6,038 | 336 |
| slice2of6 | 9,634 | 6,212 | 0 |
| slice3of6 | 9,730 | 6,208 | 0 |
| slice4of6 | 9,635 | 5,778 | 0 |
| slice5of6 | 9,696 | 6,152 | 0 |
| slice6of6 | 9,635 | 6,115 | 0 |

327 works were left unread: arXiv allows one request every 15 seconds per computer, and the arXiv queue of slice 1 was stopped on 26 Nov to keep the release on time (one more work in slice 5 was skipped after its download hung). They count as not read, never guessed, and the weekly refresh can read them later.

**Result.** 15,388 confirmed papers have Amazon Mechanical Turk as their only AWS service (44 of them also thank AWS credits). By year: 2016: 709, 2017: 912, 2018: 1,108, 2019: 1,369, 2020: 1,796, 2021: 2,198, 2022: 2,051, 2023: 1,958, 2024: 1,563, 2025: 1,064, 2026: 660. Mechanical Turk papers peaked in 2021 and have fallen since; 2026 is partial.

**Accuracy.** The human gold set predates this pass. An independent AI reader re-read 100 of these papers at random, blind: see `quality/mturk_spotcheck.csv` and the quality report. A human check is the next step.
