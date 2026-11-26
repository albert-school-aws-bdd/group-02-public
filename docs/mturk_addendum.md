# Mechanical Turk pass: addendum to release v0.3

AWS ruled on 15 Nov 2026 that Amazon Mechanical Turk counts as AWS use. OpenAlex lists 58,202 works 2016-2026 that mention Mechanical Turk and were not already among our candidates. They were split into six slices, downloaded on the team's computers with the same rules (legal open texts only, robots.txt, no text stored), and their Mechanical Turk passages read by AI with the same method (g02-0.5, verbatim check).

Slices downloaded so far: 6 of 6.

| Slice | Works processed | Open texts read |
|---|---|---|
| slice1of6 | 9,868 | 6,038 |
| slice2of6 | 9,634 | 6,212 |
| slice3of6 | 9,730 | 6,208 |
| slice4of6 | 9,635 | 5,778 |
| slice5of6 | 9,696 | 6,152 |
| slice6of6 | 9,635 | 6,115 |

Papers read by AI in this pass: 25,777; confirmed: **15,293**, of which 15,278 come from the Mechanical Turk works and 15 are earlier candidates whose only passage was about Mechanical Turk.

Confirmed papers from the Mechanical Turk works, by year: 2016: 703, 2017: 911, 2018: 1,095, 2019: 1,359, 2020: 1,780, 2021: 2,184, 2022: 2,027, 2023: 1,943, 2024: 1,549, 2025: 1,069, 2026: 658.

These papers are in the repository's full build (`python code/build_tables.py`) but not in release v0.3, the figures of the website, the notes and the quality report; they will join the next release once every slice is read. They are a lower bound for the same reasons as the rest of the inventory.
