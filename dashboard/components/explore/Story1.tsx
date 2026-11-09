"use client";

import { scaleLinear } from "d3-scale";
import { max } from "d3-array";
import { countBy, fmt, pct, plural, years } from "@/lib/explore";
import { Block, Empty, Heat, HBars, Legend, Section, type Ctx } from "./ui";

const CATS = [
  { cls: "k-U", label: "Used" },
  { cls: "k-D", label: "Open data (not also used)" },
  { cls: "k-C", label: "Credits only" },
];

export function Growth({ ctx }: { ctx: Ctx }) {
  const { fp, f, pick, builtYear } = ctx;
  const ys = years(f.y0, f.y1);
  const rows = ys.map((y) => {
    let u = 0, d = 0, c = 0;
    for (const p of fp) {
      if (p.y !== y) continue;
      if (p.cat.includes("U")) u++;
      else if (p.cat.includes("D")) d++;
      else if (p.cat.includes("C")) c++;
    }
    return { y, u, d, c, n: u + d + c };
  });
  const top = max(rows, (r) => r.n) || 0;
  const sc = scaleLinear().domain([0, Math.max(1, top)]).nice();
  const ticks = sc.ticks(4);
  const dmax = sc.domain()[1];
  const withData = rows.filter((r) => r.n > 0);
  const first = withData[0];
  const last = withData[withData.length - 1];
  const peak = withData.reduce((a, r) => (r.n > a.n ? r : a), withData[0] || { y: 0, n: 0 });
  const partial = last && last.y === builtYear;
  const take = !fp.length ? (
    "No confirmed paper matches the current filters."
  ) : first && last && first.y !== last.y ? (
    <>
      {plural(fp.length, "confirmed paper")}: from {fmt(first.n)} in {first.y} to {fmt(last.n)} in {last.y}
      {peak.y !== last.y ? `, peaking at ${fmt(peak.n)} in ${peak.y}` : ""}
      {partial ? ` (${last.y} covers only part of the year).` : "."}
    </>
  ) : (
    `${plural(fp.length, "confirmed paper")} in ${first?.y}.`
  );
  const seg = (y: number, k: "U" | "D!" | "C!", v: number, cls: string, label: string) =>
    v > 0 ? (
      <button
        key={k}
        type="button"
        className={`gseg ${cls}`}
        style={{ flexGrow: v }}
        data-tip={`${y} · ${label}: ${fmt(v)}. Click to list them.`}
        aria-label={`${y}, ${label}: ${fmt(v)} papers. Show them in the explorer`}
        onClick={() => pick({ y0: y, y1: y, cat: k })}
      />
    ) : null;
  return (
    <Section id="growth" title="Growth" takeaway={take}>
      <Legend items={CATS} />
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
                  <div className="gstack draw-y" style={{ height: `${(r.n / dmax) * 100}%`, ["--d" as string]: `${i * 70}ms` }}>
                    {seg(r.y, "U", r.u, "k-U", "Used")}
                    {seg(r.y, "D!", r.d, "k-D", "Open data, not also used")}
                    {seg(r.y, "C!", r.c, "k-C", "Credits only")}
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
              {rows.map((r) => (
                <span key={r.y}>
                  <span className="y4">{r.y}</span>
                  <span className="y2">&rsquo;{String(r.y).slice(-2)}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
      <p className="note">A paper can carry several labels. Each paper is counted once, as Used first, then Open data, then Credits only, so the bars add up to the number of papers.</p>
    </Section>
  );
}

export function Services({ ctx }: { ctx: Ctx }) {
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
  const take = top.length ? (
    <>
      {top[0].key} is named in {pct(top[0].n, fp.length)}% of confirmed papers
      {top[1] ? `, ${top[1].key} in ${pct(top[1].n, fp.length)}%` : ""}
      {top[2] ? ` and ${top[2].key} in ${pct(top[2].n, fp.length)}%.` : "."}
    </>
  ) : (
    "No service is named in the papers that match these filters."
  );
  return (
    <Section id="services" title="Services" takeaway={take}>
      {!top.length ? (
        <Empty />
      ) : (
        <div className="two">
          <Block title="Most named services" note={`Papers naming the service, out of ${fmt(fp.length)}.${unspec ? ` ${fmt(unspec)} papers name AWS without a specific service.` : ""}`}>
            <HBars rows={top.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={fp.length} onPick={(k) => pick({ svc: k })} />
          </Block>
          <Block title="How the top services evolve" note="Share of each year's papers that name the service, in %.">
            <Heat
              rowHead="Service"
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
                  text: n ? String(Math.round(sh * 100)) : "",
                  tip: `${r}, ${c}: ${n} of ${t} papers (${pct(n, t)}%). Click to list them.`,
                };
              }}
            />
          </Block>
        </div>
      )}
    </Section>
  );
}

export function Fields({ ctx }: { ctx: Ctx }) {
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
  const take = flds.length ? (
    <>
      {flds[0].key} accounts for {pct(flds[0].n, fp.length)}% of confirmed papers
      {flds[1] ? `, followed by ${flds[1].key} (${pct(flds[1].n, fp.length)}%)` : ""}. {plural(allF.length, "field")} appear in all.
    </>
  ) : (
    "No field to show for the current filters."
  );
  return (
    <Section id="fields" title="Fields" takeaway={take}>
      {!flds.length ? (
        <Empty />
      ) : (
        <>
          <div className="two two-narrow">
            <Block title="Domains" note="OpenAlex domain of each paper.">
              <HBars rows={doms.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={fp.length} onPick={(k) => pick({ x: { dom: k } })} />
            </Block>
            <Block title="Fields over the years" note="Papers per field and year; lighter cells mean more papers.">
              <Heat
                rowHead="Field"
                rows={flds.map((r) => ({ key: r.key, label: r.key }))}
                cols={ys}
                onRow={(r) => pick({ fld: r })}
                onCell={(r, c) => pick({ fld: r, y0: Number(c), y1: Number(c) })}
                cell={(r, c) => {
                  const n = cnt.get(`${r}|${c}`) || 0;
                  return { v: n / gmax, text: n ? String(n) : "", tip: `${r}, ${c}: ${plural(n, "paper")}. Click to list them.` };
                }}
              />
            </Block>
          </div>
          <Block title="Services used by each field" note="Share of the field's papers that name the service, in %.">
            <Heat
              rowHead="Field"
              rows={flds.map((r) => ({ key: r.key, label: r.key }))}
              cols={svcTop.map((s) => s.key)}
              onRow={(r) => pick({ fld: r })}
              onCell={(r, c) => pick({ fld: r, svc: String(c) })}
              cell={(r, c) => {
                const n = sc.get(`${r}|${c}`) || 0;
                const t = flds.find((x) => x.key === r)?.n || 1;
                return { v: n / t, text: n ? String(Math.round((n / t) * 100)) : "", tip: `${r} and ${c}: ${n} of ${t} papers (${pct(n, t)}%). Click to list them.` };
              }}
            />
          </Block>
        </>
      )}
    </Section>
  );
}
