"use client";

import { useT } from "@/lib/i18n/react";
import { useState } from "react";
import { scaleLinear } from "d3-scale";
import { max } from "d3-array";
import { CAT_DEF, countBy, fmt, pct, plural, years, type Funnel } from "@/lib/explore";
import { rate, takeFields, takeGrowth, takeServices, yearRows } from "@/lib/takeaways";
import { Block, ChartFrame, Empty, Heat, HBars, Section, type Ctx } from "./ui";
import { estimatedRange, isScored } from "@/lib/gold";
import { MlTracker } from "./Story3";

export function Growth({ ctx, funnel }: { ctx: Ctx; funnel: Funnel[] }) {
  const t = useT();
  const { fp, f, pick, dataYear, mon, gold } = ctx;
  const [showRange, setShowRange] = useState(false);
  const rows = yearRows(fp, f.y0, f.y1);
  const scored = isScored(gold);
  const range = (r: (typeof rows)[number]): [number, number] => {
    if (!scored) return [r.n, r.n];
    const parts = [estimatedRange(r.u, gold.categories.U), estimatedRange(r.d, gold.categories.D), estimatedRange(r.c, gold.categories.C)];
    return [parts.reduce((a, p) => a + p[0], 0), parts.reduce((a, p) => a + p[1], 0)];
  };
  const bands = showRange && scored ? rows.map(range) : null;
  const top = Math.max(max(rows, (r) => r.n) || 0, ...(bands ? bands.map((b) => b[1]) : [0]));
  const sc = scaleLinear().domain([0, Math.max(1, top)]).nice();
  const ticks = sc.ticks(4);
  const dmax = sc.domain()[1];
  const ylab = (y: number) => (y === dataYear ? `${y} (${t("to {mon}", { mon })})` : String(y));
  const seg = (y: number, k: "U" | "D!" | "C!", v: number, cls: string, label: string) =>
    v > 0 ? (
      <button
        key={k}
        type="button"
        className={`gseg ${cls}`}
        style={{ flexGrow: v }}
        data-tip={`${ylab(y)} · ${label}: ${fmt(v)}. Click to list them.`}
        aria-label={`${ylab(y)}, ${label}: ${fmt(v)} papers. List them`}
        onClick={() => pick({ y0: y, y1: y, cat: k })}
      />
    ) : null;
  const rrows = funnel.filter((r) => r.y >= f.y0 && r.y <= f.y1);
  const rmax = Math.max(0.01, ...rrows.map(rate));
  const rtop = Math.ceil(rmax * 20) / 20;
  const filtered = !!(f.fld || f.cty || f.svc || f.cat || f.strict || Object.values(f.x).some(Boolean));
  const labelHead = (i: number) => (
    <span key={i}>
      <span className="y4">{rows[i].y}</span>
      <span className="y2">&rsquo;{String(rows[i].y).slice(-2)}</span>
      {rows[i].y === dataYear ? <span className="gpart">{t("to {mon}", { mon })}</span> : null}
    </span>
  );
  return (
    <Section id="growth" takeaway={takeGrowth(fp, f.y0, f.y1, dataYear, mon, t)}>
      {scored && fp.length ? (
        <div className="range-tog">
          <button type="button" className="btn-s" aria-pressed={showRange} onClick={() => setShowRange((v) => !v)}>
            Show estimated range
          </button>
          {showRange ? (
            <p className="note">
              The light band is the estimated number of papers that really used AWS, given the measured error of the AI reading: from the count times the lower precision divided by the upper recall, to the count times the upper precision divided by the lower recall (95% intervals, human gold set of {fmt(gold.n)} papers).
            </p>
          ) : null}
        </div>
      ) : null}
      <ChartFrame title="Confirmed papers per year">
      <ul className="legend">
        {CAT_DEF.map((c, i) => (
          <li key={c.cls}>
            <span className={`sw ${c.cls}`} aria-hidden="true" />
            {i === 0 ? t("Used AWS") : i === 1 ? t("Used AWS open data (not otherwise used)") : t("Received AWS credits (only)")}
          </li>
        ))}
        {rows.some((r) => r.y === dataYear) ? (
          <li>
            <span className="sw sw-part" aria-hidden="true" />
            {t("Partial year (data to {mon})", { mon: ctx.mon })}
          </li>
        ) : null}
        {bands ? (
          <li>
            <span className="sw sw-band" aria-hidden="true" />
            Estimated range given the measured error of the AI reading
          </li>
        ) : null}
      </ul>
      {!fp.length ? (
        <Empty />
      ) : (
        <div className="gwrap">
          <div className="gaxis" aria-hidden="true">
            {ticks.map((t) => (
              <span key={t} style={{ bottom: `${(t / dmax) * 100}%` }}>
                {fmt(t)}
              </span>
            ))}
          </div>
          <div className="gplot">
            {ticks.map((t) => (
              <i key={t} className="gline" style={{ bottom: `${(t / dmax) * 100}%` }} aria-hidden="true" />
            ))}
            <div className="gcols" style={{ ["--n" as string]: rows.length }}>
              {rows.map((r, i) => (
                <div key={r.y} className="gcol">
                  {bands && bands[i][1] > 0 ? (
                    <span
                      className="gband"
                      style={{ bottom: `${(bands[i][0] / dmax) * 100}%`, height: `${((bands[i][1] - bands[i][0]) / dmax) * 100}%` }}
                      data-tip={`${ylab(r.y)}: ${fmt(r.n)} confirmed papers; estimated between ${fmt(Math.round(bands[i][0]))} and ${fmt(Math.round(bands[i][1]))} that really used AWS, given the measured error of the AI reading.`}
                    />
                  ) : null}
                  <div className={`gstack draw-y${r.y === dataYear ? " is-part" : ""}`} style={{ height: `${(r.n / dmax) * 100}%`, ["--d" as string]: `${i * 70}ms` }}>
                    {seg(r.y, "U", r.u, "k-U", "Used AWS")}
                    {seg(r.y, "D!", r.d, "k-D", "Used AWS open data, not otherwise used")}
                    {seg(r.y, "C!", r.c, "k-C", "Received AWS credits only")}
                  </div>
                  <span className="gtot draw-f" style={{ bottom: `${(r.n / dmax) * 100}%`, ["--d" as string]: `${300 + i * 70}ms` }}>
                    {fmt(r.n)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="gx" aria-hidden="true">
            <div className="gcols" style={{ ["--n" as string]: rows.length }}>
              {rows.map((_, i) => labelHead(i))}
            </div>
          </div>
        </div>
      )}
      </ChartFrame>
      <dl className="defs">
        {CAT_DEF.map((c) => (
          <div key={c.cls}>
            <dt>
              <span className={`sw ${c.cls}`} aria-hidden="true" />
              {c.label}
            </dt>
            <dd>{c.def}</dd>
          </div>
        ))}
      </dl>
      <p className="note">A paper can carry several labels. Each paper is counted once, as Used AWS first, then open data, then credits only, so the bars add up to the number of papers.</p>

      {rrows.length ? (
        <Block
          dl
          title="Share of full texts read that were confirmed"
          note={`Confirmed papers divided by full texts read, per year. Unlike the counts above, this rate is comparable across years.${filtered ? " It covers all papers of these years, whatever the other filters." : ""}`}
        >
          <div className="rate">
            <div className="rate-axis" aria-hidden="true">
              <span style={{ bottom: "100%" }}>{Math.round(rtop * 100)}%</span>
              <span style={{ bottom: "0%" }}>0%</span>
            </div>
            <div className="rate-plot" role="img" aria-label={`Confirmed divided by full texts read, per year: ${rrows.map((r) => `${ylab(r.y)} ${Math.round(rate(r) * 100)}%`).join(", ")}`}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path
                  className="rate-line"
                  vectorEffect="non-scaling-stroke"
                  d={rrows.map((r, i) => `${i ? "L" : "M"}${((i + 0.5) / rrows.length) * 100},${100 - (rate(r) / rtop) * 100}`).join(" ")}
                />
              </svg>
              {rrows.map((r, i) => (
                <span
                  key={r.y}
                  className={`rate-pt${r.y === dataYear ? " is-part" : ""}`}
                  style={{ left: `${((i + 0.5) / rrows.length) * 100}%`, bottom: `${(rate(r) / rtop) * 100}%` }}
                  data-tip={`${ylab(r.y)}: ${fmt(r.confirmed)} confirmed of ${fmt(r.text_read)} full texts read (${(rate(r) * 100).toFixed(1)}%).`}
                  tabIndex={0}
                  aria-label={`${ylab(r.y)}: ${(rate(r) * 100).toFixed(1)}%`}
                >
                  <b>{Math.round(rate(r) * 100)}%</b>
                </span>
              ))}
            </div>
            <div className="rate-x" aria-hidden="true">
              {rrows.map((r) => (
                <span key={r.y}>
                  <span className="y4">{r.y}</span>
                  <span className="y2">&rsquo;{String(r.y).slice(-2)}</span>
                </span>
              ))}
            </div>
          </div>
        </Block>
      ) : null}
    </Section>
  );
}

export function Services({ ctx }: { ctx: Ctx }) {
  const t = useT();
  const { fp, f, pick } = ctx;
  const all = countBy(fp, (p) => p.svcS);
  const top = all.slice(0, 14);
  const unspec = fp.filter((p) => p.svcS.length === 0).length;
  const heatRows = all.slice(0, 8);
  const ys = years(f.y0, f.y1);
  const yTot = new Map(ys.map((y) => [y, fp.filter((p) => p.y === y).length]));
  const cnt = new Map<string, number>();
  for (const p of fp) for (const s of p.svcS) cnt.set(`${s}|${p.y}`, (cnt.get(`${s}|${p.y}`) || 0) + 1);
  let maxShare = 0.0001;
  for (const r of heatRows) for (const y of ys) maxShare = Math.max(maxShare, (cnt.get(`${r.key}|${y}`) || 0) / (yTot.get(y) || 1));
  return (
    <Section id="services" takeaway={takeServices(fp, t)}>
      {!top.length ? (
        <Empty />
      ) : (
        <div className="two">
          <Block dl title="Most named services" note={`Papers naming the service, out of ${fmt(fp.length)}.${unspec ? ` ${fmt(unspec)} papers name AWS without a specific service.` : ""}`}>
            <HBars rows={top.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={fp.length} onPick={(k) => pick({ svc: k })} />
          </Block>
          <Block dl title="How the top services evolve" note="Share of each year's papers that name the service, in %.">
            <Heat
              rowHead="Service"
              partial={{ col: ctx.dataYear, label: t("to {mon}", { mon: ctx.mon }) }}
              rows={heatRows.map((r) => ({ key: r.key, label: r.key }))}
              cols={ys}
              onRow={(r) => pick({ svc: r })}
              onCell={(r, c) => pick({ svc: r, y0: Number(c), y1: Number(c) })}
              cell={(r, c) => {
                const n = cnt.get(`${r}|${c}`) || 0;
                const t = yTot.get(Number(c)) || 0;
                const sh = t ? n / t : 0;
                return {
                  v: sh / maxShare,
                  n,
                  text: n ? String(Math.round(sh * 100)) : "",
                  tip: `${r}, ${c}: ${n} of ${t} papers (${pct(n, t)}%). Click to list them.`,
                };
              }}
            />
          </Block>
        </div>
      )}
      <MlTracker ctx={ctx} />
    </Section>
  );
}

export function Fields({ ctx }: { ctx: Ctx }) {
  const t = useT();
  const { fp, f, pick } = ctx;
  const allF = countBy(fp, (p) => p.fld);
  const flds = allF.slice(0, 10);
  const doms = countBy(fp, (p) => p.dom);
  const ys = years(f.y0, f.y1);
  const cnt = new Map<string, number>();
  for (const p of fp) cnt.set(`${p.fld}|${p.y}`, (cnt.get(`${p.fld}|${p.y}`) || 0) + 1);
  const gmax = Math.max(1, ...flds.flatMap((r) => ys.map((y) => cnt.get(`${r.key}|${y}`) || 0)));
  const svcTop = countBy(fp, (p) => p.svcS).slice(0, 6);
  const sc = new Map<string, number>();
  for (const p of fp) for (const s of p.svcS) sc.set(`${p.fld}|${s}`, (sc.get(`${p.fld}|${s}`) || 0) + 1);
  return (
    <Section id="fields" takeaway={takeFields(fp, t)}>
      {!flds.length ? (
        <Empty />
      ) : (
        <>
          <div className="two two-narrow">
            <Block dl title="Domains" note="OpenAlex domain of each paper.">
              <HBars rows={doms.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={fp.length} onPick={(k) => pick({ x: { dom: k } })} />
            </Block>
            <Block dl title="Fields over the years" note="Papers per field and year; lighter cells mean more papers.">
              <Heat
                rowHead="Field"
                partial={{ col: ctx.dataYear, label: t("to {mon}", { mon: ctx.mon }) }}
                rows={flds.map((r) => ({ key: r.key, label: r.key }))}
                cols={ys}
                onRow={(r) => pick({ fld: r })}
                onCell={(r, c) => pick({ fld: r, y0: Number(c), y1: Number(c) })}
                cell={(r, c) => {
                  const n = cnt.get(`${r}|${c}`) || 0;
                  return { v: n / gmax, n, text: n ? String(n) : "", tip: `${r}, ${c}: ${plural(n, "paper")}. Click to list them.` };
                }}
              />
            </Block>
          </div>
          <Block dl title="Services used by each field" note="Share of the field's papers that name the service, in %.">
            <Heat
              rowHead="Field"
              rows={flds.map((r) => ({ key: r.key, label: r.key }))}
              cols={svcTop.map((s) => s.key)}
              onRow={(r) => pick({ fld: r })}
              onCell={(r, c) => pick({ fld: r, svc: String(c) })}
              cell={(r, c) => {
                const n = sc.get(`${r}|${c}`) || 0;
                const t = flds.find((x) => x.key === r)?.n || 1;
                return { v: n / t, n, text: n ? String(Math.round((n / t) * 100)) : "", tip: `${r} and ${c}: ${n} of ${t} papers (${pct(n, t)}%). Click to list them.` };
              }}
            />
          </Block>
        </>
      )}
    </Section>
  );
}
