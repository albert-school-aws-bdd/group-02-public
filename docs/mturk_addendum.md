# Mechanical Turk pass: addendum to release v0.3

AWS ruled on 15 Nov 2026 that Amazon Mechanical Turk counts as AWS use. OpenAlex lists 58,202 works 2016-2026 that mention Mechanical Turk and were not already among our candidates. They were split into six slices, downloaded on the team's computers with the same rules (legal open texts only, robots.txt, no text stored), and their Mechanical Turk passages read by AI with the same method (g02-0.5, verbatim check).

Slices downloaded so far: 2 of 6.

| Slice | Works processed | Open texts read |
|---|---|---|
| slice2of6 | 9,634 | 6,212 |
| slice3of6 | 9,730 | 6,208 |

Papers read by AI in this pass: 4,486; confirmed: **2,626**, of which 2,611 come from the Mechanical Turk works and 15 are earlier candidates whose only passage was about Mechanical Turk.

Confirmed papers from the Mechanical Turk works, by year: 2016: 114, 2017: 165, 2018: 176, 2019: 230, 2020: 317, 2021: 359, 2022: 345, 2023: 359, 2024: 271, 2025: 162, 2026: 113.

These papers are in the repository's full build (`python code/build_tables.py`) but not in release v0.3, the figures of the website, the notes and the quality report; they will join the next release once every slice is read. They are a lower bound for the same reasons as the rest of the inventory.
