"""Étape 0 : mesurer le volume de candidats par année.

Usage :
    python code/sondeo_tamano.py                    # 2016-2026
    python code/sondeo_tamano.py --years 2018 2019  # quelques années seulement

Écrit data/sizing/sondeo_<date>.csv : une ligne par année, une colonne par
requête, plus un dénominateur (`indexed_fulltext`) filtré sur les mêmes types
que les numérateurs, et des taux pour 10 000 travaux indexés.

Contrôle intégré : max(parties) <= union <= somme(parties).
"""

import argparse
import csv
import datetime as dt
import sys
import time

import requests

import config

API = "https://api.openalex.org/works"
TYPES = "type:article|preprint"


def count_by_year(extra_filter: str, years: list[int]) -> dict[int, int]:
    """Renvoie le nombre de travaux par année pour un filtre OpenAlex donné."""
    params = {
        "filter": f"{extra_filter},publication_year:{min(years)}-{max(years)},{TYPES}",
        "group_by": "publication_year",
        "per-page": 200,
    }
    if config.MAILTO:
        params["mailto"] = config.MAILTO
    if config.API_KEY:
        params["api_key"] = config.API_KEY

    for attempt in range(5):
        response = requests.get(
            API, params=params, headers={"User-Agent": config.USER_AGENT}, timeout=60
        )
        if response.status_code == 429:  # Trop de requêtes : on attend puis on réessaie.
            time.sleep(2 ** attempt)
            continue
        response.raise_for_status()
        counts = {int(g["key"]): g["count"] for g in response.json()["group_by"]}
        time.sleep(0.5)  # Pause entre requêtes, comme demandé par les règles.
        return {year: counts.get(year, 0) for year in years}
    raise RuntimeError("OpenAlex répond 429 de façon répétée.")


def fulltext(*phrases: str) -> str:
    return "fulltext.search:" + "|".join(f'"{p}"' for p in phrases)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--years", nargs="*", type=int, default=config.YEARS)
    args = parser.parse_args()
    years = sorted(args.years)

    if not config.MAILTO:
        sys.exit("Renseigner OPENALEX_MAILTO (fichier .env ou variable d'environnement).")

    columns = {"indexed_fulltext": count_by_year("has_fulltext:true", years)}
    columns["union_core"] = count_by_year(fulltext(*config.CORE_PHRASES), years)
    columns["union_core_plus_bare_AWS"] = count_by_year(
        fulltext(*config.CORE_PHRASES, "AWS"), years
    )
    parts = {}
    for phrase in config.CORE_PHRASES:
        parts[phrase] = count_by_year(fulltext(phrase), years)
        print(f"{phrase:32s} total = {sum(parts[phrase].values()):>7,}")
    columns.update(parts)

    # Contrôle de cohérence de la requête combinée (syntaxe « a|b »).
    for y in years:
        values = [parts[p][y] for p in parts]
        union = columns["union_core"][y]
        if not (max(values) <= union <= sum(values)):
            print(f"ATTENTION {y} : union {union} hors de [{max(values)}, {sum(values)}]")

    out = config.DATA / "sizing" / f"sondeo_{dt.date.today().isoformat()}.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["year", *columns, "union_core_per_10k_indexed"])
        for y in years:
            denom = columns["indexed_fulltext"][y]
            rate = round(10_000 * columns["union_core"][y] / denom, 2) if denom else ""
            writer.writerow([y, *(columns[c][y] for c in columns), rate])

    print(f"Écrit : {out}")


if __name__ == "__main__":
    main()
