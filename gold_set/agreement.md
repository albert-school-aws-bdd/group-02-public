# Gold set: agreement and the rules used on disagreements

`gold_labels.csv` follows the kit format (`paper_id, year, field, label_a, label_b, label_final, confidence, reason_if_M, services, notes`), with the labels and reason codes of `docs/04_labelling_guide.md`.

## How it was labelled

- 323 papers, drawn at random among papers with an AWS passage in an open full text, stratified by search family and keyword signal (`assignment.csv`).
- Each paper was labelled blind by two of the six team members (rotating pairs) in a labelling page that hides the AI answer: 646 labels (`labels_human.csv`).

## Agreement between the two labels

| | Papers | Share |
|---|---|---|
| Same label | 245 | 75.9 % |
| Same "counted or not" (U, D or C vs M), different categories | 31 | 9.6 % |
| Different "counted or not" | 47 | 14.6 % |

Agreement on "counted or not": 85.4 %, Cohen's kappa 0.71 (substantial).

## Rules agreed on disagreements (how `label_final` is set)

1. **Same label:** `label_final` = that label; confidence High if both gave High, otherwise Medium.
2. **Same "counted or not", different categories** (e.g. U vs U,C): `label_final` = the union of the categories both annotators gave, since each category was supported by one reader's reading of the passage (e.g. one saw the credits sentence, the other the EC2 sentence); confidence Medium.
3. **Different "counted or not"** (47 papers): settled by a third team member who reviewed every passage and both labels, without seeing the evaluated AI's answer (an independent AI reading reached the same decisions), applying `skills/aws-paper-reader/SKILL.md`; decision, decisive passage and one-sentence reason in `adjudication.csv`; confidence Medium.

Common causes of disagreement, written into the method afterwards: AWS named in the authors' own setup versus in a comparison table (M reason K or S); an Amazon award or gift without AWS credits; a third-party platform that runs on AWS; acknowledgements that thank AWS without saying for what.

## Notes on the columns

- `services` comes from the inventory (`data/papers.parquet`, AI reading) for papers whose final label counts; the annotators recorded categories, confidence and reasons, not services.
- `field` is the OpenAlex domain > field > subfield.
- The labels were given under the first version of the rules; AWS's rulings of 15 Nov 2026 (Mechanical Turk counts; AWS-based platforms alone and an Amazon Research Award alone do not) change a few of them. The quality report scores the AI reading under both versions.

Precision and recall of the AI reading against `label_final`, per category and per year: `quality/quality_report.md`.
