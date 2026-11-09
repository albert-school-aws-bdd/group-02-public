"use client";

import { useT } from "@/lib/i18n/react";
import { useMemo, useState } from "react";
import { countBy, fmt, pct, plural, years } from "@/lib/explore";
import type { Paper } from "@/lib/explore";
import { ML_SERVICES, isOpenDataSvc, pairCounts, pairKey, stackSvc, takeAwsCredits, takeOpenData, takeStack } from "@/lib/takeaways";
import { Block, Empty, Heat, HBars, Section, type Ctx } from "./ui";

// ---------- one-series bars per year (2026 hatched) ----------

export type YearRow = { y: number; n: number; t: number };

export function yearSeries(fp: Paper[], keep: (p: Paper) => boolean, y0: number, y1: number): YearRow[] {
  return years(y0, y1).map((y) => {
    const inYear = fp.filter((p) => p.y === y);
    return { y, n: inYear.filter(keep).length, t: inYear.length };
  });
}

/**
 * Bars per year. n = papers in the year that match, t = confirmed papers of that year (the denominator in every tooltip).
 * The partial year is hatched and labelled "to Nov".
 */
export function YearBars({
  rows,
  ctx,
  what,
  onBar,
  compact,
  name,
  max,
}: {
  rows: YearRow[];
  ctx: Ctx;
  /** Short phrase for tooltips, e.g. "received AWS credits". */
  what: string;
  onBar: (y: number) => void;
  compact?: boolean;
  name?: string;
  /** A scale shared with another chart (the largest value of both). */
  max?: number;
}) {
  const { dataYear, mon } = ctx;
  const peak = Math.max(1, max ?? 0, ...rows.map((r) => r.n));
  const ticks = compact ? [] : niceTicks(peak);
  const top = compact ? peak : ticks[ticks.length - 1] || peak;
  const t = useT();
  const ylab = (y: number) => (y === dataYear ? `${y} (${t("to {mon}", { mon })})` : String(y));
  return (
    <div className={`yb${compact ? " yb-c" : ""}`}>
      {!compact ? (
        <div className="yb-axis" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>
              {fmt(t)}
            </span>
          ))}
        </div>
      ) : null}
      <div className="yb-plot">
        {ticks.map((t) => (
          <i key={t} className="yb-line" style={{ bottom: `${(t / top) * 100}%` }} aria-hidden="true" />
        ))}
        <div className="yb-cols" style={{ ["--n" as string]: rows.length }}>
          {rows.map((r) => (
            <div key={r.y} className="yb-col">
              <button
                type="button"
                className={`yb-bar${r.y === dataYear ? " is-part" : ""}`}
                style={{ height: `${(r.n / top) * 100}%` }}
                data-tip={`${name ? `${name}, ` : ""}${ylab(r.y)}: ${fmt(r.n)} of ${fmt(r.t)} confirmed papers (${pct(r.n, r.t)}%) ${what}.${r.y === dataYear ? " Partial year." : ""} Click to list them.`}
                aria-label={`${name ? `${name}, ` : ""}${ylab(r.y)}: ${fmt(r.n)} of ${fmt(r.t)} confirmed papers ${what}. List them`}
                onClick={() => onBar(r.y)}
                disabled={r.n === 0}
              />
              {!compact ? (
                <span className="yb-v" style={{ bottom: `${(r.n / top) * 100}%` }}>
                  {fmt(r.n)}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </div>
      <div className="yb-x" aria-hidden="true">
        <div className="yb-cols" style={{ ["--n" as string]: rows.length }}>
          {rows.map((r, i) => {
            if (compact && i !== 0 && i !== rows.length - 1) return <span key={r.y} />;
            return (
              <span key={r.y}>
                <span className="y4">{r.y}</span>
                <span className="y2">&rsquo;{String(r.y).slice(-2)}</span>
                {r.y === dataYear && !compact ? <span className="gpart">to {mon}</span> : null}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function niceTicks(max: number): number[] {
  const step = max <= 5 ? 1 : max <= 12 ? 2 : max <= 30 ? 5 : max <= 60 ? 10 : max <= 120 ? 20 : max <= 300 ? 50 : 100;
  const top = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let t = step; t <= top; t += step) out.push(t);
  return out;
}

export const PartialKey = ({ ctx }: { ctx: Ctx }) =>
  ctx.f.y1 >= ctx.dataYear ? (
    <ul className="legend">
      <li>
        <span className="sw sw-part" aria-hidden="true" />
        {ctx.dataYear} (to {ctx.mon}): partial year, so far only
      </li>
    </ul>
  ) : null;

// ---------- /credits ----------

export function AwsCredits({ ctx }: { ctx: Ctx }) {
  const t = useT();
  const { fp, f, pick } = ctx;
  const cr = fp.filter((p) => p.cat.includes("C"));
  const both = cr.filter((p) => p.cat.includes("U"));
  const onlyCr = cr.length - both.length;
  const withFld = cr.filter((p) => p.fld);
  const withCty = cr.filter((p) => p.cty.length);
  const flds = countBy(withFld, (p) => p.fld).slice(0, 10);
  const ctys = countBy(withCty, (p) => p.cty).slice(0, 10);
  const used = countBy(both, (p) => p.svcS).slice(0, 12);
  const rows = yearSeries(fp, (p) => p.cat.includes("C"), f.y0, f.y1);
  return (
    <Section id="credits" takeaway={takeAwsCredits(fp, t)}>
      {!fp.length ? (
        <Empty />
      ) : !cr.length ? (
        <Empty>No paper that received AWS credits matches these filters.</Empty>
      ) : (
        <>
          <dl className="facts">
            <div>
              <dt>Received AWS credits</dt>
              <dd>{fmt(cr.length)}</dd>
              <p>{pct(cr.length, fp.length)}% of {fmt(fp.length)} confirmed papers</p>
            </div>
            <div>
              <dt>Also report using AWS</dt>
              <dd>{fmt(both.length)}</dd>
              <p>{pct(both.length, cr.length)}% of {fmt(cr.length)} credits papers</p>
            </div>
            <div>
              <dt>Credits only</dt>
              <dd>{fmt(onlyCr)}</dd>
              <p>{pct(onlyCr, cr.length)}% of {fmt(cr.length)} credits papers</p>
            </div>
          </dl>
          <PartialKey ctx={ctx} />
          <Block
            dl
            title="Papers that received AWS credits, per year"
            note={`Papers that thank AWS for credits or support. Each tooltip gives the number out of all confirmed papers of that year.${f.y1 >= ctx.dataYear ? ` ${ctx.dataYear} covers data to ${ctx.mon} only.` : ""}`}
          >
            <YearBars rows={rows} ctx={ctx} what="received AWS credits" onBar={(y) => pick({ y0: y, y1: y, cat: "C" })} />
          </Block>
          <div className="two">
            <Block dl title="Fields of the credits papers" note={`Share of the ${fmt(withFld.length)} credits papers that have a field.`}>
              <HBars rows={flds.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={withFld.length} onPick={(k) => pick({ fld: k, cat: "C" })} />
            </Block>
            <Block dl title="Countries of the credits papers" note={`Country of the first author. Share of the ${fmt(withCty.length)} credits papers that have a country.`}>
              <HBars rows={ctys.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={withCty.length} onPick={(k) => pick({ cty: k, cat: "C" })} />
            </Block>
          </div>
          <Block
            dl
            title="What they then used"
            note={`Services named by the ${fmt(both.length)} credits papers that also report using AWS. Share of those ${fmt(both.length)} papers. A click lists the credits papers that name the service.`}
          >
            {used.length ? <HBars rows={used.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={both.length} onPick={(k) => pick({ svc: k, cat: "C" })} /> : <Empty>None of these papers names a specific service.</Empty>}
          </Block>
        </>
      )}
    </Section>
  );
}

// ---------- /open-data ----------

const REGISTRY = (slug: string) => `https://registry.opendata.aws/${slug}/`;

export function OpenData({ ctx }: { ctx: Ctx }) {
  const t = useT();
  const { fp, f, pick } = ctx;
  const [all, setAll] = useState(false);
  const od = fp.filter((p) => p.cat.includes("D"));
  const named = od.filter((p) => p.od.length);
  const names = useMemo(() => new Map(named.flatMap((p) => p.od.map((d) => [d.slug, d.name] as const))), [named]);
  const sets = countBy(named, (p) => p.od.map((d) => d.slug));
  const shown = all ? sets : sets.slice(0, 15);
  const top = Math.max(1, ...sets.map((s) => s.n));
  const withFld = od.filter((p) => p.fld);
  const flds = countBy(withFld, (p) => p.fld).slice(0, 10);
  const rows = yearSeries(fp, (p) => p.cat.includes("D"), f.y0, f.y1);
  return (
    <Section id="open-data" takeaway={takeOpenData(fp, t)}>
      {!fp.length ? (
        <Empty />
      ) : !od.length ? (
        <Empty>No paper that used AWS open data matches these filters.</Empty>
      ) : (
        <>
          <dl className="facts facts-2">
            <div>
              <dt>Papers that used AWS open data</dt>
              <dd>{fmt(od.length)}</dd>
              <p>{pct(od.length, fp.length)}% of {fmt(fp.length)} confirmed papers</p>
            </div>
            <div>
              <dt>Name the dataset</dt>
              <dd>
                {fmt(named.length)} of {fmt(od.length)}
              </dd>
              <p>{pct(named.length, od.length)}% of open-data papers; the others do not name which dataset they used</p>
            </div>
          </dl>
          <Block
            title="Datasets named in the papers"
            note={`Papers naming the dataset, out of the ${fmt(named.length)} open-data papers that name one. A paper can name several. Click a dataset to list its papers; the arrow opens its page in the AWS Registry of Open Data.`}
            dl
          >
            <ul className="hb odl" aria-label="Datasets ranked by number of papers">
              {shown.map((s, i) => {
                const name = names.get(s.key) || s.key;
                return (
                  <li key={s.key} className="odl-row">
                    <button
                      type="button"
                      className="hb-row"
                      onClick={() => pick({ od: s.key, cat: "D" })}
                      data-tip={`${name}: ${plural(s.n, "paper")} of ${fmt(named.length)}. Click to list them.`}
                      aria-label={`${name}: ${plural(s.n, "paper")}. List them`}
                    >
                      <span className="hb-l" title={name}>
                        {name}
                      </span>
                      <span className="hb-track">
                        <span className="hb-fill draw-x" style={{ width: `${(s.n / top) * 100}%`, ["--d" as string]: `${i * 35}ms` }} />
                      </span>
                      <span className="hb-n">
                        {fmt(s.n)}
                        <i>{pct(s.n, named.length)}%</i>
                      </span>
                    </button>
                    <a className="odl-a" data-nodl="" href={REGISTRY(s.key)} target="_blank" rel="noopener noreferrer" aria-label={`${name} in the AWS Registry of Open Data (opens a new tab)`} data-tip="Open the registry page">
                      <span aria-hidden="true">↗</span>
                    </a>
                  </li>
                );
              })}
            </ul>
            {sets.length > 15 ? (
              <p className="odl-more" data-nodl="">
                <button type="button" className="btn-s" aria-expanded={all} onClick={() => setAll((a) => !a)}>
                  {all ? "Show the top 15 only" : `Show all ${fmt(sets.length)} datasets`}
                </button>
              </p>
            ) : null}
          </Block>
          <PartialKey ctx={ctx} />
          <div className="two">
            <Block
              dl
              title="Open-data papers, per year"
              note={`Papers that used AWS open data. Each tooltip gives the number out of all confirmed papers of that year.${f.y1 >= ctx.dataYear ? ` ${ctx.dataYear} covers data to ${ctx.mon} only.` : ""}`}
            >
              <YearBars rows={rows} ctx={ctx} what="used AWS open data" onBar={(y) => pick({ y0: y, y1: y, cat: "D" })} />
            </Block>
            <Block dl title="Fields of the open-data papers" note={`Share of the ${fmt(withFld.length)} open-data papers that have a field.`}>
              <HBars rows={flds.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={withFld.length} onPick={(k) => pick({ fld: k, cat: "D" })} />
            </Block>
          </div>
        </>
      )}
    </Section>
  );
}

// ---------- /stack ----------

export function Stack({ ctx }: { ctx: Ctx }) {
  const t = useT();
  const { fp, pick } = ctx;
  const withSvc = fp.filter((p) => stackSvc(p).length);
  const top = countBy(withSvc, stackSvc).slice(0, 15);
  const keys = top.map((t) => t.key);
  const pairs = useMemo(() => pairCounts(withSvc), [withSvc]);
  const totals = new Map(top.map((t) => [t.key, t.n]));
  let maxOff = 1;
  for (const a of keys) for (const b of keys) if (a !== b) maxOff = Math.max(maxOff, pairs.get(pairKey(a, b)) || 0);
  const topPairs = [...pairs.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10);
  return (
    <Section id="stack" takeaway={takeStack(fp, t)}>
      {!withSvc.length ? (
        <Empty>No paper names a specific service under these filters.</Empty>
      ) : (
        <>
          <Block
            dl
            title="Which services are named together"
            note={`Each cell counts the papers that name both services, out of ${fmt(withSvc.length)} papers that name a specific service. The cell on the diagonal is the number of papers naming that service at all. The 15 most named services; open data and AWS without a specific service are left out.`}
          >
            <Heat
              rowHead="Service"
              rotate
              rows={keys.map((k) => ({ key: k, label: k }))}
              cols={keys}
              colLabel={(c) => String(c)}
              onRow={(r) => pick({ svc: r })}
              onCell={(r, c) => (r === c ? pick({ svc: r }) : pick({ svc: r, svc2: String(c) }))}
              cell={(r, c) => {
                const rc = String(c);
                if (r === rc) {
                  const n = totals.get(r) || 0;
                  return { v: 0, n, text: String(n), tip: `${r}: named in ${fmt(n)} of ${fmt(withSvc.length)} papers (${pct(n, withSvc.length)}%). Click to list them.` };
                }
                const n = pairs.get(pairKey(r, rc)) || 0;
                const base = totals.get(r) || 0;
                return {
                  v: n / maxOff,
                  n,
                  text: n ? String(n) : "",
                  tip: `${r} and ${rc}: ${plural(n, "paper")} name both (${pct(n, base)}% of the ${fmt(base)} that name ${r}). Click to list them.`,
                };
              }}
            />
          </Block>
          <Block
            dl
            title="The ten most common pairs"
            note={`Papers naming both services, out of ${fmt(withSvc.length)} papers that name a specific service. Pairs are counted across all services, not only the 15 above.`}
          >
            <HBars
              rows={topPairs.map(([k, n]) => ({ key: k, label: k.replace("|", " + "), n }))}
              total={withSvc.length}
              onPick={(k) => {
                const [a, b] = k.split("|");
                pick({ svc: a, svc2: b });
              }}
            />
          </Block>
        </>
      )}
    </Section>
  );
}

// ---------- machine learning and generative AI (on /services) ----------

export function MlTracker({ ctx }: { ctx: Ctx }) {
  const t = useT();
  const { fp, f, pick } = ctx;
  const yrs = years(f.y0, f.y1);
  const anyMl = (p: Paper) => p.svcS.some((s) => ML_SERVICES.includes(s));
  const present = countBy(fp, (p) => p.svcS.filter((s) => ML_SERVICES.includes(s)));
  const total = fp.filter(anyMl).length;
  const rows = yearSeries(fp, anyMl, f.y0, f.y1);
  if (!present.length) return null;
  return (
    <Block
      dl
      title="Machine learning and generative AI"
      note={`Papers naming at least one machine learning or generative AI service (${present.map((p) => p.key).join(", ")}): ${fmt(total)} of ${fmt(fp.length)} confirmed papers (${pct(total, fp.length)}%). The small charts show each service per year, each on its own scale (the number under the name is its largest year). ${ctx.f.y1 >= ctx.dataYear ? `${ctx.dataYear} (to ${ctx.mon}) is a partial year: its hatched bar is not a decline.` : ""}`}
    >
      <p className="ml-sub">Any of these services, per year</p>
      <YearBars rows={rows} ctx={ctx} what="name a machine learning or generative AI service" name="Any ML or generative AI service" onBar={(y) => pick({ y0: y, y1: y })} />
      <div className="ml-grid">
        {present.map((s) => {
          const r = yrs.map((y) => ({ y, n: fp.filter((p) => p.y === y && p.svcS.includes(s.key)).length, t: fp.filter((p) => p.y === y).length }));
          const peak = Math.max(...r.map((x) => x.n));
          return (
            <figure key={s.key} className="ml-cell">
              <figcaption>
                <button type="button" className="lnk" onClick={() => pick({ svc: s.key })} aria-label={`${s.key}: ${plural(s.n, "paper")}. List them`}>
                  {s.key}
                </button>
                <span>
                  {fmt(s.n)} papers · peak {peak}
                </span>
              </figcaption>
              <YearBars compact rows={r} ctx={ctx} what={`name ${s.key}`} name={s.key} onBar={(y) => pick({ svc: s.key, y0: y, y1: y })} />
            </figure>
          );
        })}
      </div>
    </Block>
  );
}

// ---------- other clouds (on /usage) ----------

const CLOUD_NOTE = "“Named in the same passages” means the other provider appears in the sentences we read about AWS. This is not a market share: we only collected papers that mention AWS.";

export function MultiCloud({ ctx }: { ctx: Ctx }) {
  const t = useT();
  const { fp, f, pick } = ctx;
  if (!fp.length) return null;
  const anyOc = fp.filter((p) => p.oc.length);
  const provs = countBy(fp, (p) => p.oc);
  const ys = years(f.y0, f.y1);
  const yTot = new Map(ys.map((y) => [y, fp.filter((p) => p.y === y).length]));
  const cnt = (prov: string, y: number) => fp.filter((p) => p.y === y && (prov === "any" ? p.oc.length > 0 : p.oc.includes(prov))).length;
  const rowsH = [{ key: "any", label: "Any other provider" }, ...provs.map((p) => ({ key: p.key, label: p.key }))];
  let ms = 0.0001;
  for (const r of rowsH) for (const y of ys) ms = Math.max(ms, cnt(r.key, y) / (yTot.get(y) || 1));
  return (
    <div className="two multi">
      <Block
        dl
        title="Other clouds named alongside AWS, by provider"
        note={`Share of the ${fmt(fp.length)} confirmed papers whose AWS passages also name the provider. ${fmt(anyOc.length)} papers (${pct(anyOc.length, fp.length)}%) name at least one. ${CLOUD_NOTE}`}
      >
        {provs.length ? (
          <HBars
            noun="papers name it in the same passages"
            rows={[{ key: "any", label: "Any other provider", n: anyOc.length }, ...provs.map((r) => ({ key: r.key, label: r.key, n: r.n }))]}
            total={fp.length}
            onPick={(k) => pick({ oc: k })}
          />
        ) : (
          <Empty>No other provider is named in the passages of these papers.</Empty>
        )}
      </Block>
      <Block dl title="Other clouds named alongside AWS, per year" note={`Share of each year's confirmed papers, in %. Lighter cells mean a larger share. ${CLOUD_NOTE}`}>
        <Heat
          rowHead="Provider"
          rows={rowsH}
          cols={ys}
          partial={{ col: ctx.dataYear, label: t("to {mon}", { mon: ctx.mon }) }}
          onRow={(r) => pick({ oc: r })}
          onCell={(r, c) => pick({ oc: r, y0: Number(c), y1: Number(c) })}
          cell={(r, c) => {
            const n = cnt(r, Number(c));
            const t = yTot.get(Number(c)) || 0;
            const sh = t ? n / t : 0;
            const name = r === "any" ? "Any other provider" : r;
            return { v: sh / ms, n, text: n ? String(Math.round(sh * 100)) : "", tip: `${name}, ${c}: ${n} of ${t} confirmed papers (${pct(n, t)}%). Click to list them.` };
          }}
        />
      </Block>
    </div>
  );
}

export { isOpenDataSvc };
