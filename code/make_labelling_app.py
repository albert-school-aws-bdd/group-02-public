"""Build the gold-set labelling page (published as a claude.ai artifact).

Each annotator opens the page, picks their name once, and labels the passages of the papers
assigned to them. Labels are stored in the artifact database, one document per annotator
(labels/<viewer id>): annotators cannot read each other's labels, and the AI / rule labels are
never shown (blind annotation, docs/04).

Usage:
    python code/make_labelling_app.py      -> gold_set/labelling_app.html
"""

import json

import pandas as pd

import config

GOLD = config.ROOT / "gold_set"


def main() -> None:
    assign = pd.read_csv(GOLD / "assignment.csv")
    cards = {}
    for line in (GOLD / "cards.jsonl").open(encoding="utf-8"):
        c = json.loads(line)
        cards[c["openalex_id"]] = {
            "t": c["title"], "y": c["year"], "l": c["link"],
            "w": [{"s": w["section"], "x": w["text"]} for w in c["windows"]],
        }
    tasks = {}
    for r in assign.itertuples():
        for who in (r.annotator_1, r.annotator_2):
            tasks.setdefault(who, []).append(r.openalex_id)
    data = {"cards": cards, "tasks": tasks, "version": config.METHOD_VERSION}
    template = (config.ROOT / "code" / "labelling_app_template.html").read_text(encoding="utf-8")
    html = template.replace("/*__DATA__*/null", json.dumps(data, ensure_ascii=False).replace("</", "<\\/"))
    (GOLD / "labelling_app.html").write_text(html, encoding="utf-8")
    print(f"{len(cards)} papers, {sum(map(len, tasks.values()))} labels to collect -> gold_set/labelling_app.html")


if __name__ == "__main__":
    main()
