"use client";

import { line } from "d3-shape";
import { scaleLinear } from "d3-scale";
import { countBy, fmt, humanise, matches, pct, plural, years } from "@/lib/explore";
import type { Funnel, Meta } from "@/lib/explore";
import { Block, Empty, Evidence, Heat, HBars, Legend, Section, type Ctx } from "./ui";

export function Usage({ ctx }: { ctx: Ctx }) {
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
  const take = uses.length ? (
    <>
      {uses[0].key} is the most common use ({pct(uses[0].n, fp.length)}% of papers)
      {uses[1] ? `, ahead of ${uses[1].key.charAt(0).toLowerCase() + uses[1].key.slice(1)} (${pct(uses[1].n, fp.length)}%)` : ""}.
    </>
  ) : (
    "No type of use to show for the current filters."
  );
  return (
    <Section id="usage" title="What AWS is used for" takeaway={take}>
      {!uses.length ? (
        <Empty />
      ) : (
        <>
          <Block title="Type of use over time" note="Share of each year's papers, in %. Lighter cells mean a larger share.">
            <Heat
              rowHead="Type of use"
              rows={rows.map((r) => ({ key: r.key, label: r.key }))}
              cols={ys}
              onRow={(r) => pick({ x: { use: r } })}
              onCell={(r, c) => pick({ x: { use: r }, y0: Number(c), y1: Number(c) })}
              cell={(r, c) => {
                const n = cnt.get(`${r}|${c}`) || 0;
                const t = yTot.get(Number(c)) || 0;
                const sh = t ? n / t : 0;
                return { v: sh / ms, text: n ? String(Math.round(sh * 100)) : "", tip: `${r}, ${c}: ${n} of ${t} papers (${pct(n, t)}%). Click to list them.` };
              }}
            />
          </Block>
          <div className="two">
            <Block title="How the use is described" note="How the paper talks about AWS in the sentence that proves it.">
              <HBars rows={hows.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={fp.length} onPick={(k) => pick({ x: { how: k } })} />
            </Block>
            <Block title="Details given" note={`${fmt(withDet)} of ${fmt(fp.length)} papers state a detail such as an instance type, a region or a model.`}>
              {dets.length ? <HBars rows={dets.slice(0, 8).map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={fp.length} onPick={(k) => pick({ x: { det: k } })} /> : <Empty>No details recorded.</Empty>}
            </Block>
          </div>
        </>
      )}
    </Section>
  );
}

export function Credits({ ctx }: { ctx: Ctx }) {
  const { fp, f, pick, open } = ctx;
  const ys = years(f.y0, f.y1);
  const cr = fp.filter((p) => p.cat.includes("C"));
  const funders = countBy(fp, (p) => p.fundL).slice(0, 12);
  const awsFunder = fp.filter((p) => p.fundL.some((x) => /amazon web services|^aws$/i.test(x))).length;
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
  const take = fp.length ? (
    <>
      {plural(cr.length, "paper")} ({pct(cr.length, fp.length)}%) thank AWS for credits or support
      {awsFunder ? `, and ${fmt(awsFunder)} list Amazon Web Services among their funders` : ""}.
    </>
  ) : (
    "No paper matches the current filters."
  );
  return (
    <Section id="credits" title="Credits and funding" takeaway={take}>
      {!fp.length ? (
        <Empty />
      ) : (
        <>
          <div className="two">
            <Block title="Papers with a Credits label" note="Share of each year's papers, in %. Click a point to list that year.">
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
            <Block title="Funders named in the papers" note="Papers naming the funder, from the funding data of each paper.">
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
  const { f, all, pick } = ctx;
  const rows = funnel.filter((r) => r.y >= f.y0 && r.y <= f.y1);
  const sum = (k: keyof Funnel) => rows.reduce((a, r) => a + (r[k] as number), 0);
  const stages = [
    { key: "candidates", label: "Candidates screened", n: sum("candidates") },
    { key: "text_read", label: "Full text read", n: sum("text_read") },
    { key: "aws_in_body", label: "AWS named in the text", n: sum("aws_in_body") },
    { key: "ai_read", label: "Read by AI", n: sum("ai_read") },
    { key: "confirmed", label: "Confirmed use", n: sum("confirmed") },
  ];
  const smax = Math.max(1, stages[0].n);
  const mention = sum("mention_only");
  const noText = sum("no_open_text");
  const notDl = sum("not_downloaded");
  const cand = stages[0].n;
  const reasons = Object.entries(meta.mention_reasons).sort((a, b) => b[1] - a[1]);
  const reasonTotal = reasons.reduce((a, r) => a + r[1], 0);
  const base = all.filter((p) => matches(p, { ...f, strict: false }));
  const edges = countBy(base, (p) => p.edge);
  const strictN = base.filter((p) => p.edge === "").length;
  const take = stages[2].n ? (
    <>
      Of {fmt(stages[2].n)} full texts that name AWS, {fmt(stages[4].n)} ({pct(stages[4].n, stages[2].n)}%) show real use; {fmt(mention)} only mention it.
    </>
  ) : (
    "No full text was read for these years."
  );
  return (
    <Section id="method" title="Method and coverage" takeaway={take}>
      <p className="lede2">
        We start from every paper OpenAlex lists as mentioning AWS, read the open full texts, and keep a paper only if a sentence shows the authors used AWS, opened AWS open data or thanked AWS for credits. Counts below follow the year range of the filter bar.
      </p>
      <div className="two">
        <Block title="From candidates to confirmed papers">
          <ul className="fn">
            {stages.map((s, i) => (
              <li key={s.key}>
                <span className="fn-l">{s.label}</span>
                <span className="fn-track">
                  <span className="hb-fill draw-x" style={{ width: `${Math.max(0.6, (s.n / smax) * 100)}%`, ["--d" as string]: `${i * 90}ms` }} />
                </span>
                <span className="hb-n">
                  {fmt(s.n)}
                  <i>{i ? `${pct(s.n, stages[i - 1].n)}% of previous` : ""}</i>
                </span>
              </li>
            ))}
          </ul>
        </Block>
        <Block title="Coverage of the candidates" note="Most candidates have no open full text yet, or are still queued for download.">
          <div className="cov" role="img" aria-label={`Full text read ${fmt(stages[1].n)}, no open text ${fmt(noText)}, not downloaded yet ${fmt(notDl)}`}>
            <span className="k-U draw-x" style={{ flexGrow: stages[1].n, ["--d" as string]: "0ms" }} data-tip={`Full text read: ${fmt(stages[1].n)}`} />
            <span className="k-C draw-x" style={{ flexGrow: noText, ["--d" as string]: "120ms" }} data-tip={`No open full text: ${fmt(noText)}`} />
            <span className="k-D draw-x" style={{ flexGrow: notDl, ["--d" as string]: "240ms" }} data-tip={`Not downloaded yet: ${fmt(notDl)}`} />
          </div>
          <Legend
            items={[
              { cls: "k-U", label: `Full text read: ${fmt(stages[1].n)} (${pct(stages[1].n, cand)}%)` },
              { cls: "k-C", label: `No open full text: ${fmt(noText)} (${pct(noText, cand)}%)` },
              { cls: "k-D", label: `Not downloaded yet: ${fmt(notDl)} (${pct(notDl, cand)}%)` },
            ]}
          />
        </Block>
      </div>
      <Block title="Year by year">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Candidates</th>
                <th scope="col">Full text read</th>
                <th scope="col">AWS in text</th>
                <th scope="col">Read by AI</th>
                <th scope="col">Confirmed</th>
                <th scope="col">Used / Open data / Credits</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.y}>
                  <th scope="row">
                    <button type="button" className="lnk" onClick={() => pick({ y0: r.y, y1: r.y })} aria-label={`List the confirmed papers of ${r.y}`}>
                      {r.y}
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Block>
      <div className="two">
        <Block title="Why a mention does not count" note={`${fmt(reasonTotal)} papers name AWS without using it. All years.`}>
          <HBars rows={reasons.map(([k, n]) => ({ key: k, label: k, n }))} total={reasonTotal} noun="papers" />
        </Block>
        <Block title="Strict and broad counts" note={`${fmt(strictN)} of ${fmt(base.length)} papers pass the strict test. The rest are edge cases, kept in the broad count.`}>
          {edges.length ? <HBars rows={edges.map((r) => ({ key: r.key, label: humanise(r.key), n: r.n }))} total={base.length} onPick={(k) => pick({ strict: false, x: { edge: k } })} /> : <Empty>No edge case in the current selection.</Empty>}
        </Block>
      </div>
      <div className="two meta-row">
        <Block title="Sources">
          <p className="body-p">{meta.sources}.</p>
          <p className="status" data-status>
            Data status: {meta.status}. Built {meta.built}, method {meta.method_version}.
          </p>
        </Block>
        <aside className="gold" aria-label="Human-checked precision and recall">
          <p className="gold-tag">Not available yet</p>
          <h3 className="blk-t">Human-checked precision and recall (gold set)</h3>
          <p className="body-p">A sample of papers checked by hand will measure how often the AI reading is right. Coming Wednesday.</p>
        </aside>
      </div>
    </Section>
  );
}
