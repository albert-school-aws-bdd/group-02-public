"""Step 0: measure the number of candidates per year.

Usage:
    python code/sondeo_tamano.py                    # 2016-2026
    python code/sondeo_tamano.py --years 2018 2019  # a few years only

Writes data/sizing/sondeo_<date>.csv: one row per year, one column per query,
plus a denominator (`indexed_fulltext`) filtered on the same types as the
numerators, and rates per 10,000 indexed works.

Built-in check: max(parts) <= union <= sum(parts).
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
    """Number of works per year for a given OpenAlex filter."""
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
        if response.status_code == 429:  # too many requests: wait, then retry
            time.sleep(2 ** attempt)
            continue
        response.raise_for_status()
        counts = {int(g["key"]): g["count"] for g in response.json()["group_by"]}
        time.sleep(0.5)  # pause between requests, as the rules ask
        return {year: counts.get(year, 0) for year in years}
    raise RuntimeError("OpenAlex keeps answering 429.")


def fulltext(*phrases: str) -> str:
    return "fulltext.search:" + "|".join(f'"{p}"' for p in phrases)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--years", nargs="*", type=int, default=config.YEARS)
    args = parser.parse_args()
    years = sorted(args.years)

    if not config.MAILTO:
        sys.exit("Set OPENALEX_MAILTO (.env file or environment variable).")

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

    # Consistency check of the combined query.
    for y in years:
        values = [parts[p][y] for p in parts]
        union = columns["union_core"][y]
        if not (max(values) <= union <= sum(values)):
            print(f"WARNING {y}: union {union} outside [{max(values)}, {sum(values)}]")

    out = config.DATA / "sizing" / f"sondeo_{dt.date.today().isoformat()}.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["year", *columns, "union_core_per_10k_indexed"])
        for y in years:
            denom = columns["indexed_fulltext"][y]
            rate = round(10_000 * columns["union_core"][y] / denom, 2) if denom else ""
            writer.writerow([y, *(columns[c][y] for c in columns), rate])

    print(f"Written: {out}")


if __name__ == "__main__":
    main()
