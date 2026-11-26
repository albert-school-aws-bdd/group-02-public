# Mechanical Turk pass: addendum to release v0.3

AWS ruled on 15 Nov 2026 that Amazon Mechanical Turk counts as AWS use. OpenAlex lists 58,202 works 2016-2026 that mention Mechanical Turk and were not already among our candidates. They were split into six slices, downloaded on the team's computers with the same rules (legal open texts only, robots.txt, no text stored), and their Mechanical Turk passages read by AI with the same method (g02-0.5, verbatim check).

Slices downloaded so far: 4 of 6.

| Slice | Works processed | Open texts read |
|---|---|---|
| slice2of6 | 9,634 | 6,212 |
| slice3of6 | 9,730 | 6,208 |
| slice4of6 | 9,635 | 5,778 |
| slice6of6 | 9,635 | 6,115 |

Papers read by AI in this pass: 17,321; confirmed: **10,258**, of which 10,243 come from the Mechanical Turk works and 15 are earlier candidates whose only passage was about Mechanical Turk.

Confirmed papers from the Mechanical Turk works, by year: 2016: 466, 2017: 622, 2018: 743, 2019: 948, 2020: 1,195, 2021: 1,456, 2022: 1,341, 2023: 1,311, 2024: 1,044, 2025: 685, 2026: 432.

These papers are in the repository's full build (`python code/build_tables.py`) but not in release v0.3, the figures of the website, the notes and the quality report; they will join the next release once every slice is read. They are a lower bound for the same reasons as the rest of the inventory.
