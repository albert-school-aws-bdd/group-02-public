"use client";
import { useLang } from "@/lib/i18n/react";
import { frenchTypo } from "@/lib/i18n";

import { useT } from "@/lib/i18n/react";
import { line } from "d3-shape";
import { scaleLinear } from "d3-scale";
import { countBy, edgeName, fmt, matches, pct, plural, years } from "@/lib/explore";
import type { Funnel, Meta } from "@/lib/explore";
import { rate, takeCredits, takeMethod, takeUsage } from "@/lib/takeaways";
import { Block, Empty, Evidence, Heat, HBars, Legend, Section, type Ctx } from "./ui";
import Link from "next/link";
import { MultiCloud } from "./Story3";
import { GOLD_LABEL, dateTxt, isScored, pctTxt, rangeTxt, type Gold } from "@/lib/gold";

export function Usage({ ctx }: { ctx: Ctx }) {
  const t = useT();
  const { fp, f, pick } = ctx;
  const uses = countBy(fp, (p) => p.use);
  const hows = countBy(fp, (p) => p.how);
  const dets = countBy(fp, (p) => p.detL);
  const withDet = fp.filter((p) => p.detL.length).length;
  const ys = years(f.y0, f.y1);
  const rows = uses.slice(0, 7);
  const cnt = new Map<string, number>();
  for (const p of fp) cnt.set(`${p.use}|${p.y}`, (cnt.get(`${p.use}|${p.y}`) || 0) + 1);
  const yTot = new Map(ys.map((y) => [y, fp.filter((p) => p.y === y).length]));
  let ms = 0.0001;
  for (const r of rows) for (const y of ys) ms = Math.max(ms, (cnt.get(`${r.key}|${y}`) || 0) / (yTot.get(y) || 1));
  return (
    <Section id="usage" takeaway={takeUsage(fp, t)}>
      {!uses.length ? (
        <Empty />
      ) : (
        <>
          <Block dl title="Type of use over time" note="Share of each year's papers, in %. Lighter cells mean a larger share.">
            <Heat
              rowHead="Type of use"
              partial={{ col: ctx.dataYear, label: t("to {mon}", { mon: ctx.mon }) }}
              rows={rows.map((r) => ({ key: r.key, label: r.key }))}
              cols={ys}
              onRow={(r) => pick({ x: { use: r } })}
              onCell={(r, c) => pick({ x: { use: r }, y0: Number(c), y1: Number(c) })}
              cell={(r, c) => {
                const n = cnt.get(`${r}|${c}`) || 0;
                const t = yTot.get(Number(c)) || 0;
                const sh = t ? n / t : 0;
                return { v: sh / ms, n, text: n ? String(Math.round(sh * 100)) : "", tip: `${r}, ${c}: ${n} of ${t} papers (${pct(n, t)}%). Click to list them.` };
              }}
            />
          </Block>
          <div className="two">
            <Block dl title="How the use is described" note="How the paper talks about AWS in the sentence that proves it.">
              <HBars rows={hows.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={fp.length} onPick={(k) => pick({ x: { how: k } })} />
            </Block>
            <Block dl title="Details given" note={`${fmt(withDet)} of ${fmt(fp.length)} papers state a detail such as an instance type, a region or a model.`}>
              {dets.length ? <HBars rows={dets.slice(0, 8).map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={fp.length} onPick={(k) => pick({ x: { det: k } })} /> : <Empty>No details recorded.</Empty>}
            </Block>
          </div>
          <MultiCloud ctx={ctx} />
        </>
      )}
    </Section>
  );
}

export function Credits({ ctx }: { ctx: Ctx }) {
  const t = useT();
  const { fp, f, pick, open, dataYear, mon } = ctx;
  const ys = years(f.y0, f.y1);
  const cr = fp.filter((p) => p.cat.includes("C"));
  const funders = countBy(fp, (p) => p.fundL).slice(0, 12);
  const pts = ys.map((y) => {
    const t = fp.filter((p) => p.y === y).length;
    const n = cr.filter((p) => p.y === y).length;
    return { y, t, n, s: t ? n / t : 0 };
  });
  const smax = Math.max(0.01, ...pts.map((p) => p.s));
  const VW = 640, VH = 340, ml = 40, mr = 16, mt = 16, mb = 28;
  const x = scaleLinear().domain([ys[0], ys[ys.length - 1] || ys[0] + 1]).range([ml, VW - mr]);
  const y = scaleLinear().domain([0, smax]).nice().range([VH - mb, mt]);
  const yt = y.ticks(4);
  const path = line<(typeof pts)[number]>().x((d) => x(d.y)).y((d) => y(d.s))(pts) || "";
  const examples = [...cr].sort((a, b) => (a.date < b.date ? 1 : -1)).filter((p) => p.s.length < 320).slice(0, 3);
  return (
    <Section id="funding" takeaway={takeCredits(fp, t)}>
      {!fp.length ? (
        <Empty />
      ) : (
        <>
          <div className="two">
            <Block dl title="Papers that received AWS credits" note={`Share of each year's papers, in %. Click a point to list that year.${f.y1 >= dataYear ? ` ${dataYear} covers data to ${mon} only.` : ""}`}>
              <div className="lc">
                <svg viewBox={`0 0 ${VW} ${VH}`} role="group" aria-label="Share of papers acknowledging credits, per year">
                  {yt.map((t) => (
                    <g key={t}>
                      <line className="lc-grid" x1={ml} x2={VW - mr} y1={y(t)} y2={y(t)} />
                      <text className="lc-tick" x={ml - 8} y={y(t) + 4} textAnchor="end">
                        {Math.round(t * 100)}
                      </text>
                    </g>
                  ))}
                  <path d={path} className="lc-line" pathLength={1} />
                  {pts.map((d) => (
                    <g key={d.y}>
                      <text className="lc-tick" x={x(d.y)} y={VH - 8} textAnchor="middle">
                        {ys.length > 7 ? String(d.y).slice(-2).padStart(3, "’") : d.y}
                      </text>
                      <circle
                        className="lc-pt draw-f"
                        cx={x(d.y)}
                        cy={y(d.s)}
                        r="5"
                        data-tip={`${d.y}: ${d.n} of ${d.t} papers (${pct(d.n, d.t)}%) mention credits. Click to list them.`}
                        role="button"
                        tabIndex={0}
                        aria-label={`${d.y}: ${d.n} of ${d.t} papers mention credits. Show them in the explorer`}
                        onClick={() => pick({ y0: d.y, y1: d.y, cat: "C" })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            pick({ y0: d.y, y1: d.y, cat: "C" });
                          }
                        }}
                      />
                    </g>
                  ))}
                </svg>
              </div>
            </Block>
            <Block dl title="Funders named in the papers" note="Papers naming the funder, from the funding data of each paper. Shares are out of all papers shown.">
              {funders.length ? <HBars rows={funders.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={fp.length} onPick={(k) => pick({ x: { fund: k } })} /> : <Empty>No funder recorded.</Empty>}
            </Block>
          </div>
          {examples.length ? (
            <Block title="What the thanks look like">
              <ul className="quotes">
                {examples.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="quote" onClick={() => open(p.id)} aria-label={`Open ${p.t}`}>
                      <Evidence p={p} />
                      <span className="quote-m">
                        {p.t} · {p.y}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Block>
          ) : null}
        </>
      )}
    </Section>
  );
}

export function Method({ ctx, funnel, meta }: { ctx: Ctx; funnel: Funnel[]; meta: Meta }) {
  const t = useT();
  const { f, all, pick, dataYear, mon } = ctx;
  const rows = funnel.filter((r) => r.y >= f.y0 && r.y <= f.y1);
  const sum = (k: keyof Funnel) => rows.reduce((a, r) => a + (r[k] as number), 0);
  const stages = [
    { key: "candidates", label: t("Candidates screened"), n: sum("candidates") },
    { key: "text_read", label: t("Full text read"), n: sum("text_read") },
    { key: "aws_in_body", label: t("AWS named in the text"), n: sum("aws_in_body") },
    { key: "ai_read", label: t("Read by AI"), n: sum("ai_read") },
    { key: "confirmed", label: t("Confirmed use"), n: sum("confirmed") },
  ];
  const LOGMAX = Math.max(1, Math.ceil(Math.log10(Math.max(10, stages[0].n))));
  const bar = (n: number) => (n > 0 ? Math.max(1.5, (Math.log10(n) / LOGMAX) * 100) : 0);
  const noText = sum("no_open_text");
  const notDl = sum("not_downloaded");
  const cand = stages[0].n;
  const reasons = Object.entries(meta.mention_reasons).sort((a, b) => b[1] - a[1]);
  const reasonTotal = reasons.reduce((a, r) => a + r[1], 0);
  const base = all.filter((p) => matches(p, { ...f, strict: false }));
  const edges = countBy(base, (p) => p.edge);
  const strictN = base.filter((p) => p.edge === "").length;
  const border = base.length - strictN;
  const tickVals = Array.from({ length: LOGMAX + 1 }, (_, i) => 10 ** i);
  const ylab = (y: number) => (y === dataYear ? `${y} (to ${mon})` : String(y));
  return (
    <Section id="method" takeaway={takeMethod(rows, t)}>
      <p className="lede2">
        {t("We start from every paper OpenAlex lists as mentioning AWS, read the open full texts, and keep a paper only if a sentence shows the authors used AWS, opened AWS open data or thanked AWS for credits. Only the year range applies on this screen.")}
      </p>
      <div className="two">
        <Block dl title={t("From candidates to confirmed papers")} note={t("Bar length is on a log scale: each tick is ten times the one before, so every step stays readable.")}>
          <ul className="fn">
            {stages.map((s, i) => (
              <li key={s.key}>
                <span className="fn-l">{s.label}</span>
                <span className="fn-track">
                  <span className="hb-fill draw-x" style={{ width: `${bar(s.n)}%`, ["--d" as string]: `${i * 90}ms` }} />
                </span>
                <span className="hb-n">
                  {fmt(s.n)}
                  <i>{i ? t("{p}% of previous", { p: pct(s.n, stages[i - 1].n) }) : ""}</i>
                </span>
              </li>
            ))}
          </ul>
          <div className="fn-ticks" aria-hidden="true">
            <span />
            <span className="fn-scale">
              {tickVals.map((v, i) => (
                <span key={v} style={{ left: `${(i / LOGMAX) * 100}%` }}>
                  {v >= 1000 ? `${v / 1000}k` : v}
                </span>
              ))}
            </span>
            <span />
          </div>
        </Block>
        <Block dl title={t("Coverage of the candidates")} note={t("Candidates without an open full text cannot be read: they are listed, never guessed.")}>
          <div className="cov" role="img" aria-label={`Full text read ${fmt(stages[1].n)}, no open text ${fmt(noText)}, not downloaded yet ${fmt(notDl)}`}>
            <span className="k-U draw-x" style={{ flexGrow: stages[1].n, ["--d" as string]: "0ms" }} data-tip={`Full text read: ${fmt(stages[1].n)}`} />
            <span className="k-C draw-x" style={{ flexGrow: noText, ["--d" as string]: "120ms" }} data-tip={`No open full text: ${fmt(noText)}`} />
            <span className="k-D draw-x" style={{ flexGrow: notDl, ["--d" as string]: "240ms" }} data-tip={`Not downloaded yet: ${fmt(notDl)}`} />
          </div>
          <Legend
            items={[
              { cls: "k-U", label: `${t("Full text read")}: ${fmt(stages[1].n)} (${pct(stages[1].n, cand)}%)` },
              { cls: "k-C", label: `${t("No open full text")}: ${fmt(noText)} (${pct(noText, cand)}%)` },
              ...(notDl ? [{ cls: "k-D", label: `${t("Not downloaded yet")}: ${fmt(notDl)} (${pct(notDl, cand)}%)` }] : []),
            ]}
          />
        </Block>
      </div>
      <Block title={t("Year by year")} note={t("The last column divides confirmed papers by full texts read, so years are comparable. {y} covers data to {m}", { y: dataYear, m: mon }) + (String(mon).endsWith(".") ? "" : ".")}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">{t("Year")}</th>
                <th scope="col">{t("Candidates")}</th>
                <th scope="col">{t("Full text read")}</th>
                <th scope="col">{t("AWS in text")}</th>
                <th scope="col">{t("Read by AI")}</th>
                <th scope="col">{t("Confirmed")}</th>
                <th scope="col">{t("Used AWS / open data / credits")}</th>
                <th scope="col">{t("Confirmed ÷ read")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.y}>
                  <th scope="row">
                    <button type="button" className="lnk" onClick={() => pick({ y0: r.y, y1: r.y })} aria-label={`List the confirmed papers of ${ylab(r.y)}`}>
                      {ylab(r.y)}
                    </button>
                  </th>
                  <td>{fmt(r.candidates)}</td>
                  <td>{fmt(r.text_read)}</td>
                  <td>{fmt(r.aws_in_body)}</td>
                  <td>{fmt(r.ai_read)}</td>
                  <td>{fmt(r.confirmed)}</td>
                  <td>
                    {fmt(r.used)} / {fmt(r.open_data)} / {fmt(r.credits)}
                  </td>
                  <td>{(rate(r) * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Block>
      <div className="two">
        <Block dl title={t("Why a mention does not count")} note={t("{n} papers name AWS without using it. All years.", { n: fmt(reasonTotal) })}>
          <HBars rows={reasons.map(([k, n]) => ({ key: k, label: k, n }))} total={reasonTotal} noun="papers" />
        </Block>
        <Block dl title="Clear and borderline cases" note={`${fmt(strictN)} of ${fmt(base.length)} confirmed papers are clear cases. The other ${fmt(border)} are borderline: our decision relies on a provisional rule. The toggle on the other screens keeps or leaves them out.`}>
          {edges.length ? <HBars rows={edges.map((r) => ({ key: r.key, label: edgeName(r.key), n: r.n }))} total={base.length} onPick={(k) => pick({ strict: false, x: { edge: k } })} /> : <Empty>No borderline case in the current selection.</Empty>}
        </Block>
      </div>
      <div className="two meta-row">
        <Block title="Sources">
          <p className="body-p">{meta.sources}.</p>
          <p className="status" data-status>
            Data status: {meta.status}. Built {meta.built}, method {meta.method_version}.
          </p>
        </Block>
        <div className="meta-links">
          <h3 className="blk-t">Versions and citation</h3>
          <p className="body-p">Counts change as more texts are read. Every release is listed, and the dataset can be cited with its version.</p>
          <p className="pd-links">
            <Link className="btn-s" href="/releases">
              Data releases
            </Link>
            <button type="button" className="btn-s" aria-haspopup="dialog" onClick={() => window.dispatchEvent(new CustomEvent("cf:panel", { detail: "cite" }))}>
              Cite this dataset
            </button>
          </p>
        </div>
      </div>
      <Accuracy gold={ctx.gold} />
    </Section>
  );
}

function Accuracy({ gold }: { gold: Gold }) {
  const scored = isScored(gold);
  return (
    <section id="accuracy" className="acc" aria-labelledby="acc-t">
      <p className="gold-tag">{scored ? `Scored ${dateTxt(gold.date)}` : "Pending"}</p>
      <h3 id="acc-t" className="blk-t">
        Accuracy of the AI reading
      </h3>
      {scored ? (
        <>
          <p className="body-p">
            An AI model reads each text and decides whether AWS was really used. We checked it against a human gold set of {fmt(gold.n)} papers, labelled blind by two people. The two people agreed on {pctTxt(gold.agreement)} of the papers. Precision answers: of the papers we confirm, how many really are? Recall answers: of the papers that really are, how many do we find? Ranges are 95% intervals.
          </p>
          <div className="tbl-wrap">
            <table className="tbl tbl-acc">
              <caption className="sr-only">Precision and recall of the AI reading, per category</caption>
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Precision (95% range)</th>
                  <th scope="col">Recall (95% range)</th>
                  <th scope="col">Confirmed and right</th>
                  <th scope="col">Confirmed but wrong</th>
                  <th scope="col">Missed</th>
                </tr>
              </thead>
              <tbody>
                {(["U", "D", "C"] as const).map((k) => {
                  const c = gold.categories[k];
                  return c ? (
                    <tr key={k}>
                      <th scope="row">{GOLD_LABEL[k]}</th>
                      <td>{rangeTxt(c.precision)}</td>
                      <td>{rangeTxt(c.recall)}</td>
                      <td>{fmt(c.tp)}</td>
                      <td>{fmt(c.fp)}</td>
                      <td>{fmt(c.fn)}</td>
                    </tr>
                  ) : null;
                })}
              </tbody>
            </table>
          </div>
          <p className="note">Numbers of papers in the gold set: {fmt(gold.n)} in all. The Growth screen can show an estimated range around each yearly count, built from these intervals.</p>
          {gold.whole_pipeline ? <WholePipeline wp={gold.whole_pipeline} first={gold.n} /> : null}
        </>
      ) : (
        <>
          <p className="body-p">
            The AI reading has not yet been checked against a human gold set, so no precision or recall is published. Until then, treat every count as an AI judgement that can be wrong.
          </p>
          <ol className="steps acc-steps">
            <li>
              <b>500 papers</b> are labelled by hand.
            </li>
            <li>
              <b>Two people label each paper blind</b>: without seeing the AI answer, each decides whether AWS was used, open data was used or credits were received. Their agreement is reported.
            </li>
            <li>
              <b>Precision and recall</b> are computed for each category, with 95% intervals. Precision: of the papers we confirm, how many really are? Recall: of the papers that really are, how many do we find?
            </li>
            <li>
              The Growth screen then offers an <b>estimated range</b> around each yearly count, built from these intervals.
            </li>
          </ol>
          {gold.note ? <p className="note">{gold.note}</p> : null}
        </>
      )}
    </section>
  );
}

function WholePipeline({ wp, first }: { wp: { papers: number; precision: [number, number, number]; recall: [number, number, number] }; first: number }) {
  const { lang } = useLang();
  const L = (v: Record<"en" | "fr" | "es" | "it", string>) => (lang === "fr" ? frenchTypo(v.fr) : v[lang as "en" | "es" | "it"] ?? v.en);
  return (
    <div className="acc-wp">
      <h4 className="blk-t">{L({ en: "Accuracy of the whole pipeline", fr: "Précision du pipeline entier", es: "Precisión de todo el pipeline", it: "Accuratezza dell’intera pipeline" })}</h4>
      <p className="body-p">
        {L({
          en: `The ${fmt(first)} papers above measure the AI reading. ${fmt(wp.papers)} more papers were drawn among every paper whose open text we read, including those the pipeline did not count, and labelled blind by two people each. Of the papers we confirm, ${rangeTxt(wp.precision)} really used AWS; of the papers that really used AWS, we find ${rangeTxt(wp.recall)}. Papers without an open text are not covered: they are reported, never guessed.`,
          fr: `Les ${fmt(first)} articles ci-dessus mesurent la lecture par l’IA. ${fmt(wp.papers)} articles de plus ont été tirés parmi tous les articles dont nous avons lu le texte ouvert, y compris ceux que le pipeline n’a pas comptés, et étiquetés à l’aveugle par deux personnes chacun. Parmi les articles que nous confirmons, ${rangeTxt(wp.precision)} ont vraiment utilisé AWS ; parmi les articles qui ont vraiment utilisé AWS, nous en trouvons ${rangeTxt(wp.recall)}. Les articles sans texte ouvert ne sont pas couverts : ils sont signalés, jamais devinés.`,
          es: `Los ${fmt(first)} artículos de arriba miden la lectura por IA. Se sortearon ${fmt(wp.papers)} artículos más entre todos los artículos cuyo texto abierto leímos, incluidos los que el pipeline no contó, y dos personas etiquetaron cada uno a ciegas. De los artículos que confirmamos, ${rangeTxt(wp.precision)} usaron AWS de verdad; de los que usaron AWS de verdad, encontramos ${rangeTxt(wp.recall)}. Los artículos sin texto abierto no están cubiertos: se señalan, nunca se adivinan.`,
          it: `I ${fmt(first)} articoli qui sopra misurano la lettura dell’IA. Altri ${fmt(wp.papers)} articoli sono stati estratti tra tutti quelli di cui abbiamo letto il testo aperto, compresi quelli che la pipeline non ha contato, ed etichettati alla cieca da due persone ciascuno. Tra gli articoli che confermiamo, il ${rangeTxt(wp.precision)} ha davvero usato AWS; tra quelli che hanno davvero usato AWS, ne troviamo il ${rangeTxt(wp.recall)}. Gli articoli senza testo aperto non sono coperti: sono segnalati, mai indovinati.`,
        })}
      </p>
    </div>
  );
}
