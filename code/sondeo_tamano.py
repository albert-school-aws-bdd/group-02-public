"""Étape 0 : mesurer le volume de candidats par année et par expression.

Usage :
    python code/sondeo_tamano.py                    # toutes les expressions, 2016-2026
    python code/sondeo_tamano.py --years 2018 2019  # quelques années seulement

Écrit data/sizing/sondeo_<date>.csv.
"""

import argparse
import csv
import datetime as dt
import sys
import time

import requests

import config

API = "https://api.openalex.org/works"


def count_by_year(fulltext: str, years: list[int]) -> dict[int, int]:
    """Renvoie le nombre de travaux par année pour une recherche plein texte."""
    params = {
        "filter": (
            f"fulltext.search:{fulltext},"
            f"publication_year:{min(years)}-{max(years)},"
            "type:article|preprint"
        ),
        "group_by": "publication_year",
        "per-page": 200,
    }
    if config.MAILTO:
        params["mailto"] = config.MAILTO
    if config.API_KEY:
        params["api_key"] = config.API_KEY

    response = requests.get(
        API, params=params, headers={"User-Agent": config.USER_AGENT}, timeout=60
    )
    response.raise_for_status()

    counts = {int(g["key"]): g["count"] for g in response.json()["group_by"]}
    return {year: counts.get(year, 0) for year in years}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--years", nargs="*", type=int, default=config.YEARS)
    args = parser.parse_args()

    if not config.MAILTO:
        sys.exit("Renseigner OPENALEX_MAILTO (fichier .env ou variable d'environnement).")

    queries = {f'"{p}"': f'"{p}"' for p in config.CORE_PHRASES}
    queries["UNION_CORE"] = "|".join(f'"{p}"' for p in config.CORE_PHRASES)
    queries['"AWS" (seul)'] = '"AWS"'

    out = config.DATA / "sizing" / f"sondeo_{dt.date.today().isoformat()}.csv"
    out.parent.mkdir(parents=True, exist_ok=True)

    with out.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["query"] + args.years)
        for label, query in queries.items():
            counts = count_by_year(query, args.years)
            writer.writerow([label] + [counts[y] for y in args.years])
            print(f"{label:40s} total = {sum(counts.values()):>7,}")
            time.sleep(0.5)  # Pause entre requêtes, comme demandé par les règles.

    print(f"Écrit : {out}")


if __name__ == "__main__":
    main()
