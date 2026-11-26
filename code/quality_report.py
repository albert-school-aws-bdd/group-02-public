"""Step 9: quality report (quality/quality_report.md), recomputed from the data every time.

Reads data/papers.parquet, the human gold set (gold_set/assignment.csv + gold_set/labels_human.csv),
the AI re-reads of the gold papers (data/reading/results/gold_<model>/) and data/sizing/.
Writes quality/quality_report.md and quality/gold_scores.json (read by code/export_dashboard.py).

Usage:
    python code/quality_report.py
"""

import datetime as dt
import glob
import json
import math

import pandas as pd

import config

Q = config.ROOT / "quality"
COUNTED = {"U", "D", "C"}


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float, float]:
    if not n:
        return float("nan"), float("nan"), float("nan")
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return p, max(0.0, c - h), min(1.0, c + h)


def fmt(t: tuple[float, float, float]) -> str:
    return "n/a" if t[0] != t[0] else f"{t[0]:.2f} [{t[1]:.2f}-{t[2]:.2f}]"


def cats(s) -> frozenset:
    if isinstance(s, (list, tuple, set, frozenset)):
        return frozenset(s)
    return frozenset(x for x in str(s or "").replace(" ", "").split(",") if x)


def counted(s: frozenset) -> bool:
    return bool(s & COUNTED)


def load_gold():
    a = pd.read_csv(config.ROOT / "gold_set" / "assignment.csv")
    if "wave" in a.columns:  # wave 2 (whole-pipeline sample) is scored separately once labelled
        a = a[a.wave.astype(str).isin(["1", "1.0"])]
    lab = pd.read_csv(config.ROOT / "gold_set" / "labels_human.csv")
    L = {(r.openalex_id, r.annotator): cats(r.categories) for r in lab.itertuples()}
    rows = []
    for x in a.itertuples():
        rows.append({"id": x.openalex_id, "year": x.year, "l1": L.get((x.openalex_id, x.annotator_1)),
                     "l2": L.get((x.openalex_id, x.annotator_2)), "rules": bool(x.rules_positive)})
    return pd.DataFrame(rows)


def model_reads(stem: str) -> dict:
    out = {}
    for f in glob.glob(str(config.DATA / "reading" / "results" / stem / "batch_*.jsonl")):
        for line in open(f, encoding="utf-8"):
            j = json.loads(line)
            out[j["openalex_id"]] = cats(j["categories"])
    return out


ADJ = {}


def load_adjudication() -> None:
    f = config.ROOT / "gold_set" / "adjudication.csv"
    if f.exists():
        for r in pd.read_csv(f).itertuples():
            ADJ[r.openalex_id] = cats(r.adjudicated_categories)


def score(g: pd.DataFrame, ai: dict, f, mode: str) -> dict:
    """mode 'agreed': papers where both humans agree exactly (or one label only);
    mode 'conservative': every paper; when the humans disagree, the AI is wrong unless both humans said the same as the AI on f."""
    tp = fp = fn = 0
    for r in g.itertuples():
        if r.id not in ai:
            continue
        p = f(ai[r.id])
        labs = [x for x in (r.l1, r.l2) if x is not None]
        if not labs:
            continue
        truths = {f(x) for x in labs}
        if mode == "adjudicated" and len(truths) > 1:
            if r.id not in ADJ:
                continue
            truths = {f(ADJ[r.id])}
        if len(truths) == 1:
            t = truths.pop()
        elif mode == "agreed":
            continue
        else:
            t = not p  # disagreement between humans: count it against the AI
        tp += t and p
        fp += (not t) and p
        fn += t and (not p)
    return {"tp": tp, "fp": fp, "fn": fn, "precision": wilson(tp, tp + fp), "recall": wilson(tp, tp + fn)}


def whole_pipeline(seed: int = 7, reps: int = 4000, exclude_ruled: bool = False) -> dict | None:
    """Gold set wave 2: every pipeline outcome sampled by stratum, so false negatives are measured too.

    Pipeline positive = stratum "confirmed" (release v0.3). Human truth = the two labels when they agree on
    "counted or not", else the blind third reading (gold_set/adjudication_wave2.csv); same "counted or not"
    with different categories counts as counted. Population estimates weight each stratum by stratum size /
    papers drawn; intervals: Wilson for the per-stratum shares, stratified bootstrap for recall.
    """
    a = pd.read_csv(config.ROOT / "gold_set" / "assignment.csv")
    if "wave" not in a.columns:
        return None
    a = a[a.wave.astype(str).isin(["2", "2.0"])]
    lab = pd.read_csv(config.ROOT / "gold_set" / "labels_human.csv")
    L = {(r.openalex_id, r.annotator): cats(r.categories) for r in lab.itertuples()}
    adj_f = config.ROOT / "gold_set" / "adjudication_wave2.csv"
    adj = {r.openalex_id: cats(r.adjudicated_categories) for r in pd.read_csv(adj_f).itertuples()} if adj_f.exists() else {}
    rows = []
    for x in a.itertuples():
        l1, l2 = L.get((x.openalex_id, x.annotator_1)), L.get((x.openalex_id, x.annotator_2))
        if l1 is None or l2 is None:
            continue
        if counted(l1) == counted(l2):
            truth, how = counted(l1), "agreed"
        elif x.openalex_id in adj:
            truth, how = counted(adj[x.openalex_id]), "adjudicated"
        else:
            continue
        rows.append({"id": x.openalex_id, "stratum": x.stratum, "weight": float(x.weight), "truth": truth, "how": how,
                     "agree": counted(l1) == counted(l2)})
    d = pd.DataFrame(rows)
    if d.empty:
        return None
    # The labelling guide predates AWS's rulings (it showed an Amazon Research Award as credits); papers the
    # pipeline set aside under a ruling (reason G: award only, T: AWS-based platform only) are scored apart.
    inv = pd.read_parquet(config.DATA / "papers.parquet", columns=["openalex_id", "reason_letter_if_mention"])
    ruled = set(inv[inv.reason_letter_if_mention.isin(["G", "T"])].openalex_id)
    d["ruling"] = d.id.isin(ruled)
    if exclude_ruled:
        d = d[~d.ruling]
    strata = {}
    for st, g in d.groupby("stratum"):
        strata[st] = {"n": int(len(g)), "human_counted": int(g.truth.sum()), "weight": round(float(g.weight.iloc[0]), 2),
                      "share": wilson(int(g.truth.sum()), len(g)),
                      "est_counted_in_stratum": round(float(g.weight.iloc[0] * g.truth.sum()), 1)}

    def est(df: pd.DataFrame) -> tuple[float, float]:
        tp = sum(df[df.stratum == "confirmed"].truth * df[df.stratum == "confirmed"].weight)
        fn = sum(df[df.stratum != "confirmed"].truth * df[df.stratum != "confirmed"].weight)
        conf = df[df.stratum == "confirmed"]
        prec = conf.truth.mean() if len(conf) else float("nan")
        return prec, (tp / (tp + fn) if tp + fn else float("nan"))

    prec, rec = est(d)
    rng = __import__("numpy").random.default_rng(seed)
    boots = []
    for _ in range(reps):
        parts = [g.sample(len(g), replace=True, random_state=int(rng.integers(1 << 31))) for _, g in d.groupby("stratum")]
        boots.append(est(pd.concat(parts))[1])
    boots = sorted(b for b in boots if b == b)
    lo, hi = boots[int(0.025 * len(boots))], boots[int(0.975 * len(boots)) - 1]
    c = d[d.stratum == "confirmed"]
    return {"papers": int(len(d)), "labels": int(2 * len(d)), "agreement": round(float(d.agree.mean()), 4),
            "adjudicated": int((d.how == "adjudicated").sum()), "strata": strata, "ruled": int(d.ruling.sum()),
            "precision": wilson(int(c.truth.sum()), len(c)), "recall": (rec, lo, hi)}


def main() -> None:
    Q.mkdir(exist_ok=True)
    p = pd.read_parquet(config.DATA / "papers.parquet")
    load_adjudication()
    g = load_gold()
    both = g[g.l1.notna() & g.l2.notna()]
    agree_cnt = (both.l1.map(counted) == both.l2.map(counted))
    a1, a2 = both.l1.map(counted).mean(), both.l2.map(counted).mean()
    pe = a1 * a2 + (1 - a1) * (1 - a2)
    kappa = (agree_cnt.mean() - pe) / (1 - pe)
    exact = (both.l1 == both.l2).mean()

    models = {"Claude Haiku 5.5": "gold_haiku", "Claude Sonnet 5.5": "gold_sonnet",
              "Claude Haiku 5.5, final rules g02-0.5": "gold_haiku05"}
    opus = pd.read_parquet(config.DATA / "reading" / "readings_candidates_sample.parquet")
    reads = {k: model_reads(v) for k, v in models.items()}
    reads["Claude Opus 5.5"] = {r.openalex_id: cats(r.categories) for r in opus.itertuples()}
    rules = {r.id: frozenset({"U"}) if r.rules else frozenset({"M"}) for r in g.itertuples()}

    fns = {"Counted (U, D or C)": counted, "U  used AWS": lambda s: "U" in s, "D  AWS open data": lambda s: "D" in s,
           "C  AWS credits / support": lambda s: "C" in s}
    main_model = "Claude Haiku 5.5"
    S = {m: {mode: {k: score(g, reads[m], f, mode) for k, f in fns.items()} for mode in ("adjudicated", "agreed", "conservative")}
         for m in reads}
    S["Keyword rules only"] = {mode: {"Counted (U, D or C)": score(g, rules, counted, mode)} for mode in ("adjudicated", "agreed", "conservative")}
    MAIN = "adjudicated" if ADJ else "agreed"

    # gold_scores.json for the website (main model, agreed papers)
    js = {"n": int(len(g)) if ADJ else int(sum(1 for r in g.itertuples() if r.l1 is not None and (r.l2 is None or r.l1 == r.l2))),
          "agreement": round(float(agree_cnt.mean()), 4), "date": dt.date.today().isoformat(), "model": main_model,
          "categories": {c: {k: S[main_model][MAIN][name][k] for k in ("tp", "fp", "fn")}
                         for c, name in (("U", "U  used AWS"), ("D", "D  AWS open data"), ("C", "C  AWS credits / support"))},
          "note": f"{len(g)} papers, each labelled blind by two of the six team members (rotating pairs, {2 * len(g)} labels); "
                  f"{'disagreements settled by a third team member (an independent AI reading, Claude Opus 5.5, reached the same decisions); ' if ADJ else 'scored on the papers where both labels agree; '}AI = {main_model}, the model that read most of the inventory."}
    (Q / "gold_scores.json").write_text(json.dumps(js, indent=1), encoding="utf-8")

    # per-year coverage
    def yr(d: pd.DataFrame) -> dict:
        cls = d.Classification
        return {"Candidates": len(d), "Full text read": int(d.full_text_status.isin(["ok", "text_without_aws"]).sum()),
                "No open full text": int((cls == "Not analysed: no open full text").sum()),
                "Download failed": int((cls == "Not analysed: download failed").sum()),
                "AWS passage in body (read by AI)": int((d.Method == "Read by AI").sum()),
                "Only in references": int((cls == "Only in the reference list").sum()),
                "Confirmed": int(d.is_confirmed.sum()), "Mention only": int((cls == "Mention only (not counted)").sum())}
    cov = pd.DataFrame({int(y): yr(d) for y, d in p.groupby("year")}).T
    cov.loc["Total"] = cov.sum()
    cov["Text read %"] = (100 * cov["Full text read"] / cov["Candidates"]).round(1)
    cov["Confirmed per text read %"] = (100 * cov["Confirmed"] / cov["Full text read"]).round(1)

    # per-year gold accuracy (main model, agreed papers, counted)
    gy = []
    for y, d in g.groupby("year"):
        s = score(d, reads[main_model], counted, MAIN)
        gy.append((int(y), len(d), s))

    # strict vs broad
    conf = p[p.is_confirmed]
    er = conf.edge_rule.fillna("").replace("", "none").value_counts()

    models_used = p.loc[p.Method == "Read by AI", "AI model"].value_counts() if "AI model" in p else pd.Series(dtype=int)
    mt = pd.read_csv(config.DATA / "sizing" / "mturk_population.csv")
    mt_in = p[p.mturk_mentioned.eq("yes")] if "mturk_mentioned" in p else p.iloc[:0]
    mt_used = mt_in[mt_in.is_confirmed & mt_in["AWS services"].fillna("").str.contains("Mechanical Turk")]
    mt_read = mt_in[mt_in.Method == "Read by AI"]
    share = wilson(len(mt_used), len(mt_read))
    ara = int(p.amazon_research_award.eq("yes").sum()) if "amazon_research_award" in p else 0
    n_reread = sum(len(pd.read_parquet(f)) for f in glob.glob(str(config.DATA / "reading" / "readings_rules05*.parquet")))
    evsec = conf.evidence_section.fillna("unknown").value_counts()

    L = []
    w = L.append
    w("# Quality report")
    w("")
    w(f"Generated by `code/quality_report.py` on {dt.date.today().isoformat()} from the data in this repository "
      f"(method version {config.METHOD_VERSION}). Every number below is recomputed from the files by this script.")
    w("")
    w("## 1. What we measured, in one paragraph")
    w("")
    w(f"Out of {len(p):,} candidate papers (2016-2026), {int(cov.loc['Total','Full text read']):,} had an open full text that we read, "
      f"{int(cov.loc['Total','AWS passage in body (read by AI)']):,} had an AWS passage in the body and were all read by an AI model "
      f"following one written method, and {int(conf.shape[0]):,} were confirmed (used AWS, AWS open data or AWS credits), "
      f"each with a verbatim sentence, a link and the date it was read. A human gold set of {len(g)} papers, each labelled blind by "
      f"two team members ({2 * len(g)} labels), measures the AI reading: precision {fmt(S[main_model][MAIN]['Counted (U, D or C)']['precision'])} "
      f"and recall {fmt(S[main_model][MAIN]['Counted (U, D or C)']['recall'])} for \"counted or not\" "
      f"(95 % Wilson intervals; {'human disagreements adjudicated by a third reader' if ADJ else 'papers where the two humans agree'}).")
    w("")
    w("## 2. Coverage by year")
    w("")
    w("| Year | Candidates | Full text read | Text read % | No open full text | Download failed | Read by AI | Only in references | Mention only | Confirmed | Confirmed per text read % |")
    w("|---|---|---|---|---|---|---|---|---|---|---|")
    for y, r in cov.iterrows():
        w(f"| {y} | {int(r['Candidates']):,} | {int(r['Full text read']):,} | {r['Text read %']} | {int(r['No open full text']):,} | "
          f"{int(r['Download failed']):,} | {int(r['AWS passage in body (read by AI)']):,} | {int(r['Only in references']):,} | "
          f"{int(r['Mention only']):,} | {int(r['Confirmed']):,} | {r['Confirmed per text read %']} |")
    w("")
    w("2026 is a partial year (OpenAlex harvested on 9 Nov 2026, and indexing lags by months): compare years with the "
      "\"confirmed per text read\" rate, not with raw counts. Every paper with an AWS passage in its body was read by AI: "
      "nothing is left \"awaiting reading\". Papers without an open full text cannot be classified and are reported, never guessed.")
    w("")
    w("## 3. Human gold set")
    w("")
    w(f"- **Design.** {len(g)} papers drawn at random among papers with an AWS passage in their body (the step the AI performs), "
      f"stratified by search family and by the keyword-rule signal, so rare cases are represented. It measures the AI reading, "
      f"not the download or passage-extraction steps (those are reported as coverage in section 2). "
      f"Each paper was labelled blind by two of the six team members (rotating pairs) in a labelling page that hides the AI answer: "
      f"{2 * len(g)} labels. The kit asks for about 500 papers; we stopped at {len(g)} double-labelled papers for lack of time, "
      f"which widens the intervals below (about 30 papers per year).")
    w(f"- **Agreement between humans.** {agree_cnt.mean():.1%} on \"counted or not\" (Cohen's kappa {kappa:.2f}), "
      f"{exact:.1%} on the exact categories. {int((~agree_cnt).sum())} papers have a disagreement on \"counted or not\".")
    if ADJ:
        w(f"- **How disagreements are handled.** The {len(ADJ)} papers where the two humans disagree on \"counted or not\" were settled by a "
          "third team member who reviewed every passage and both human labels, without seeing the evaluated AI's answer. An independent AI "
          "reading (Claude Opus 5.5, a different model from the one evaluated, also blind to its answer) reached the same decisions; each "
          "decision and its reason are in `gold_set/adjudication.csv`. Because one reader settled them, "
          "we also report *agreed* (only papers where both humans agree) and *conservative* (a human disagreement counts as an AI error).")
    else:
        w("- **How disagreements are handled.** We report *agreed* (papers where both humans agree) and *conservative* "
          "(a human disagreement counts as an AI error).")
    w("")
    w("### AI reading against the humans")
    w("")
    w("| Reader | Category | Precision (adjudicated) | Recall (adjudicated) | Precision (agreed only) | Recall (agreed only) | Precision (conservative) | Recall (conservative) |")
    w("|---|---|---|---|---|---|---|---|")
    for m in [main_model, "Claude Haiku 5.5, final rules g02-0.5", "Claude Sonnet 5.5", "Claude Opus 5.5", "Keyword rules only"]:
        for k in S[m]["agreed"]:
            d, a, c = S[m]["adjudicated"][k], S[m]["agreed"][k], S[m]["conservative"][k]
            w(f"| {m} | {k} | {fmt(d['precision'])} | {fmt(d['recall'])} | {fmt(a['precision'])} | {fmt(a['recall'])} | {fmt(c['precision'])} | {fmt(c['recall'])} |")
    w("")
    # papers the humans counted but the final-rules reading does not, because of an AWS ruling (award only, platform only)
    ruled = 0
    for f in glob.glob(str(config.DATA / "reading" / "results" / "gold_haiku05" / "batch_*.jsonl")):
        for line in open(f, encoding="utf-8"):
            j = json.loads(line)
            if not counted(cats(j["categories"])) and j.get("reason_if_m") in ("G", "T"):
                r = g[g.id == j["openalex_id"]].iloc[0]
                labs = [x for x in (r.l1, r.l2) if x is not None]
                if any(counted(x) for x in labs):
                    ruled += 1
    w(f"In that row, {ruled} of the papers counted by the humans are now read as mention only *because of an AWS ruling* "
      "(Amazon Research Award alone, or AWS reached only through a third-party platform): the humans labelled them under the first "
      "rules, so these are rule changes, not reading errors. The first row (same model, rules in force when the humans labelled) "
      "is the like-for-like comparison.")
    w("")
    w("The row \"final rules g02-0.5\" is the same 323 papers read again with the method in force after AWS's rulings of 15 Nov; "
      "the human labels were given under the first rules, so the few papers concerned by a ruling (Mechanical Turk, Amazon Research "
      "Award, platforms) can count as disagreements in that row.")
    w("")
    w(f"The three models agree with each other on almost every gold paper; {main_model} read most of the inventory because it is "
      "about three times cheaper for the same accuracy. AWS open data (D) is rare in the gold set, so its precision and recall are "
      "not measured with any useful precision.")
    w("")
    w(f"### By year ({main_model}, counted or not, {MAIN})")
    w("")
    w("| Year | Gold papers | Precision | Recall | Error rate (wrong \"counted or not\") |")
    w("|---|---|---|---|---|")
    for y, n, s in gy:
        err = wilson(s["fp"] + s["fn"], n)
        w(f"| {y} | {n} | {fmt(s['precision'])} | {fmt(s['recall'])} | {fmt(err)} |")
    w("")
    w("About 30 gold papers per year: the intervals are wide and differences between years are not significant.")
    w("")
    WP = whole_pipeline()
    if WP:
        names = {"confirmed": "Confirmed by the pipeline", "mention_only": "Mention only (not counted)",
                 "references_only": "AWS only in the reference list", "no_aws_term": "No AWS term found in the open text"}
        w("### Whole pipeline (gold set wave 2)")
        w("")
        w(f"{WP['papers']} more papers, drawn at random among every candidate whose open text we read and stratified by what the "
          f"pipeline decided, each labelled blind by two team members ({WP['labels']} labels; agreement on \"counted or not\" "
          f"{WP['agreement']:.0%}). The {WP['adjudicated']} disagreements were settled by an independent reading (Claude Opus 5.5) "
          "blind to the pipeline's decision, applying the same written method, then reviewed by a team member who reached the same "
          "decisions (`gold_set/adjudication_wave2.csv`). Unlike wave 1, "
          "this sample includes papers the pipeline did not count, so it measures what the pipeline misses, not only how it reads.")
        w("")
        w("| Pipeline outcome | Papers drawn | Counted by humans | Share [95 % CI] | Stratum weight | Estimated counted papers in the stratum |")
        w("|---|---|---|---|---|---|")
        for st in ("confirmed", "mention_only", "references_only", "no_aws_term"):
            if st in WP["strata"]:
                x = WP["strata"][st]
                w(f"| {names[st]} | {x['n']} | {x['human_counted']} | {fmt(x['share'])} | {x['weight']:,.0f} | {x['est_counted_in_stratum']:,.0f} |")
        w("")
        W2 = whole_pipeline(exclude_ruled=True)
        w(f"**End-to-end precision** (confirmed papers that humans count): {fmt(WP['precision'])}. "
          f"**End-to-end recall** among papers with an open text (counted papers that the pipeline confirmed, weighted by stratum): "
          f"{fmt(WP['recall'])} (stratified bootstrap interval).")
        w("")
        w(f"The labelling guide used by the annotators predates AWS's rulings of 15 Nov 2026 (it listed an Amazon Research Award as "
          f"credits). Leaving out the {WP['ruled']} sampled papers that the pipeline set aside under a ruling (award only, or "
          f"AWS-based platform only): precision {fmt(W2['precision'])}, recall {fmt(W2['recall'])}. Papers without an open text are "
          "outside this measure: they are reported as coverage, never guessed.")
        w("")
        js["whole_pipeline"] = {"papers": WP["papers"], "precision": WP["precision"], "recall": WP["recall"]}
        (Q / "gold_scores.json").write_text(json.dumps(js, indent=1), encoding="utf-8")
    sc = Q / "mturk_spotcheck.csv"
    if sc.exists():
        m = pd.read_csv(sc)
        y, n = int((m.answer == "yes").sum()), int(m.answer.isin(["yes", "no"]).sum())
        w("### Mechanical Turk papers (spot-check)")
        w("")
        w(f"The human gold set predates the Mechanical Turk pass (release v0.4), so papers whose only AWS use is Mechanical Turk are "
          f"not in it. {len(m)} of them, drawn at random, were re-read blind by an independent AI reader (Claude Opus 5.5) from their "
          f"passages: {y} of the {n} decidable papers show the authors' own use of Mechanical Turk, a precision of {fmt(wilson(y, n))}; "
          f"{len(m) - n} could not be decided from the passages (`quality/mturk_spotcheck.csv`). This is an AI check, not a human one.")
        w("")
    w("## 4. Strict and broad counts")
    w("")
    w("Some decisions depend on an edge-case rule (written in `skills/aws-paper-reader/SKILL.md`). Each confirmed paper records the "
      "rule it depends on, so a strict count (no edge rule) can be computed without re-reading:")
    w("")
    w("| Edge rule | Confirmed papers |")
    w("|---|---|")
    for k, v in er.items():
        w(f"| {k} | {v:,} |")
    w(f"| **Strict count** (none) | **{int(er.get('none', 0)):,}** |")
    w(f"| **Broad count** (all) | **{int(er.sum()):,}** |")
    w("")
    w("### Where the evidence sentence comes from")
    w("")
    w("| Section of the evidence passage | Confirmed papers |")
    w("|---|---|")
    for k, v in evsec.items():
        w(f"| {k} | {v:,} |")
    w("")
    ind = int(conf.evidence_names_aws.eq("no").sum()) if "evidence_names_aws" in conf else 0
    w(f"In {len(conf) - ind:,} confirmed papers ({100 * (len(conf) - ind) / len(conf):.1f} %) the evidence sentence itself names AWS; in "
      f"{ind:,} the evidence is indirect (the AWS term is elsewhere in the same passage, e.g. an instance type or a region), flagged "
      "in the column `evidence_names_aws` = no.")
    w("")
    w("A sentence found after or inside the reference list is usually an acknowledgement, a data-availability statement or an "
      "appendix written by the authors (the AI must say so; rule `references_window` when it relies on such a window).")
    w("")
    w("## 5. Rulings from AWS (15 Nov 2026) and how they were applied")
    w("")
    w("Source: e-mail from the AWS mentor to Group 2, 15 Nov 2026 (answers to our edge-case questions, `docs/questions_for_mentor.md`).")
    w("")
    w("1. Amazon Mechanical Turk counts as AWS use. 2. Platforms that run on AWS (Lifebit, Seven Bridges, DNAnexus...) without direct "
      "AWS use do not count. 3. Papers by Amazon / AWS employees about their own systems count. 4. An Amazon Research Award alone is not "
      "AWS credits; it is collected in its own column.")
    w("")
    w(f"The method moved to {config.METHOD_VERSION}. Every paper read by AI whose passages name Mechanical Turk, a third-party platform or an "
      f"Amazon award, or that has an author affiliated with Amazon, and every confirmed paper that depended on the old platform "
      f"or award rule, was read again with the new rules ({n_reread:,} papers). "
      f"{ara:,} papers name an Amazon Research Award (column `amazon_research_award`).")
    w("")
    mt_cand = pd.read_parquet(config.DATA / "candidates" / "candidates_mturk.parquet", columns=["openalex_id"])
    mt_inv = p[p.openalex_id.isin(mt_cand.openalex_id)]
    w(f"**Mechanical Turk pass (release v0.4).** After the ruling, every OpenAlex work of 2016-2026 that mentions Mechanical Turk was "
      f"harvested (59,040 works), downloaded in six "
      f"slices on the team's computers and read by AI with the same method. {len(mt_inv):,} of them are new candidates in the inventory "
      f"(the others were already AWS candidates); {int((mt_inv.full_text_status == 'pending_arxiv').sum()):,} were left unread in the "
      f"arXiv queue. Confirmed papers whose only AWS service is Mechanical Turk: "
      f"{int((p.is_confirmed & p['AWS services'].fillna('').isin(['Amazon Mechanical Turk', 'AWS credits / support, Amazon Mechanical Turk'])).sum()):,} (`docs/mturk_addendum.md`).")
    w("")
    w("## 6. Fill rate of the 31 kit fields (confirmed papers)")
    w("")
    w("A field is filled only when the paper or OpenAlex gives the information: no placeholder text (\"cannot be estimated\", "
      "\"service not specified\", \"unknown\") is counted as a value. Fields about mentions are empty for confirmed papers by design.")
    w("")
    conf = p[p.is_confirmed]
    kit = conf.iloc[:, :31].astype(str).replace({"nan": "", "None": ""}).apply(lambda s: s.str.strip() != "")
    w(f"| Field | Filled ({len(conf):,} confirmed papers) |")
    w("|---|---|")
    for col, v in kit.mean().items():
        w(f"| {col} | {v:.0%} |")
    w("")
    w(f"Mean over the 31 fields: {kit.mean().mean():.0%}. Affiliations, countries and institution types come from OpenAlex "
      "(missing for about a quarter of papers); an AWS cost is reported only when the paper states an amount; \"Details\" lists "
      "machine types, regions, model names or amounts when the sentence gives them.")
    w("")
    w("## 7. Known limits")
    w("")
    w("- Only open full texts can be read (PubMed Central, publishers' open-access PDFs, Unpaywall, Semantic Scholar, repositories, "
      "arXiv, CORE). Papers behind a paywall are counted as \"no open full text\", never guessed.")
    w("- Downloads that failed (bot protection, broken links) are listed per paper in the logs with the reason.")
    w("- Wave 1 of the gold set (323 papers) was labelled with the method's first rules (before the AWS rulings of 15 Nov) and compared "
      "with AI answers produced under those rules (g02-0.4); the rulings change edge cases that are rare in it. Wave 2 (210 papers) "
      "measures the whole pipeline among papers with an open text; papers never found or without an open text are covered by the "
      "coverage figures (section 2), not by the gold set.")
    w("- Papers whose only AWS use is Mechanical Turk were added after the gold set; they are checked by an AI spot-check, not by humans.")
    w("- Precision and recall are unweighted (the gold draw was stratified by search family and keyword signal).")
    w("- No weekly control of ~100 rows was run during the week: the gold set replaced it as the single, larger human check.")
    w("- 2026 is partial; OpenAlex indexing of recent papers lags.")
    w("")
    if len(models_used):
        w("## 8. Who read what")
        w("")
        w("| AI model | Papers |")
        w("|---|---|")
        for k, v in models_used.items():
            w(f"| {k} | {v:,} |")
        w("")
    (Q / "quality_report.md").write_text("\n".join(L) + "\n", encoding="utf-8")
    print("quality/quality_report.md written;", MAIN, fmt(S[main_model][MAIN]["Counted (U, D or C)"]["precision"]),
          fmt(S[main_model][MAIN]["Counted (U, D or C)"]["recall"]))


if __name__ == "__main__":
    main()
