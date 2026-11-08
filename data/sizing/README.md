# Sondage de volume 2016-2026

Mesuré le 8 novembre 2026 via l'API OpenAlex (`/works`, `group_by=publication_year`).

- Filtre commun : `publication_year:2016-2026` et `type:article|preprint`.
- Chaque colonne compte les articles dont le texte intégral contient l'expression, via le filtre `fulltext.search`.
- `all_works_with_fulltext` sert de dénominateur : c'est le nombre de travaux dont OpenAlex indexe le texte intégral (`has_fulltext:true`), tous types confondus.

## Définition des colonnes

| Colonne | Expressions recherchées (OU) |
|---|---|
| `core_aws_phrases` | "Amazon Web Services", "Amazon EC2", "Amazon S3", "SageMaker", "Amazon Bedrock", "AWS Lambda", "Registry of Open Data on AWS", "AWS Open Data", "AWS Cloud Credits", "Amazon Braket", "Amazon Redshift", "Amazon EMR", "Elastic MapReduce", "Amazon Athena", "AWS Batch" |
| `core_aws_phrases_plus_bare_AWS` | Les mêmes expressions, plus le sigle seul "AWS" |
| Autres colonnes | Une seule expression chacune |

## Lecture

- **Ensemble principal : 40 474 candidats sur 2016-2026.** Pour 2026, on obtient 6 433 candidats, contre 6 506 dans le pilote : la liste d'expressions est donc cohérente avec celle du pilote.
- **Avec le sigle seul « AWS » : 114 417 candidats**, soit près de trois fois plus. Ce surplus contient beaucoup de faux amis :
  - *automatic weather station* (station météo automatique) ;
  - *American Welding Society* (société américaine de soudage).
- Les comptages par année doivent être lus avec les dates de lancement des services. Par exemple, SageMaker a été lancé fin 2017 et Bedrock en 2023 : leurs comptages ne peuvent pas démarrer avant.
