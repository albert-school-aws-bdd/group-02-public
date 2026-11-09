// One-line takeaways, computed from the data. Used by the hub (all papers) and by every screen (filtered papers).
import { countBy, fmt, pct, type Filters, type Funnel, type Paper } from "./explore";
import type { T } from "./i18n";

const cp = (t: T, n: number) => (n === 1 ? t("{n} confirmed paper", { n: fmt(n) }) : t("{n} confirmed papers", { n: fmt(n) }));
const pp = (t: T, n: number) => (n === 1 ? t("{n} paper", { n: fmt(n) }) : t("{n} papers", { n: fmt(n) }));

export type YearRow = { y: number; u: number; d: number; c: number; n: number };

/** Confirmed papers per year. A paper counts once: Used first, then Open data, then Credits. */
export function yearRows(fp: Paper[], y0: number, y1: number): YearRow[] {
  const rows: YearRow[] = [];
  for (let y = y0; y <= y1; y++) {
    let u = 0, d = 0, c = 0;
    for (const p of fp) {
      if (p.y !== y) continue;
      if (p.cat.includes("U")) u++;
      else if (p.cat.includes("D")) d++;
      else if (p.cat.includes("C")) c++;
    }
    rows.push({ y, u, d, c, n: u + d + c });
  }
  return rows;
}

export function takeGrowth(fp: Paper[], y0: number, y1: number, dataYear: number, mon: string, t: T): string {
  if (!fp.length) return t("No confirmed paper matches the current filters.");
  const rows = yearRows(fp, y0, y1).filter((r) => r.n > 0);
  const first = rows[0];
  const full = rows.filter((r) => r.y < dataYear);
  const part = rows.find((r) => r.y === dataYear);
  const lastFull = full[full.length - 1];
  const tail = part ? ` ${t("{y} (to {mon}) is a partial year: {n} so far.", { y: dataYear, mon, n: fmt(part.n) })}` : "";
  if (!lastFull || first.y === lastFull.y) {
    return part && !lastFull ? t("{c} so far in {y} (to {mon}), a partial year.", { c: cp(t, part.n), y: dataYear, mon }) : `${t("{c} in {y}.", { c: cp(t, fp.length), y: first.y })}${tail}`;
  }
  return `${t("{c}: from {a} in {ya} to {b} in {yb}.", { c: cp(t, fp.length), a: fmt(first.n), ya: first.y, b: fmt(lastFull.n), yb: lastFull.y })}${tail}`;
}

export function takeServices(fp: Paper[], t: T): string {
  const top = countBy(fp, (p) => p.svcS).slice(0, 3);
  if (!top.length) return t("No service is named in the papers that match these filters.");
  const a = top[0], b = top[1], c = top[2];
  const P = (n: number) => `${pct(n, fp.length)}`;
  if (c) return t("{a} is named in {pa}% of confirmed papers, {b} in {pb}% and {c} in {pc}%.", { a: a.key, pa: P(a.n), b: b.key, pb: P(b.n), c: c.key, pc: P(c.n) });
  if (b) return t("{a} is named in {pa}% of confirmed papers, {b} in {pb}%.", { a: a.key, pa: P(a.n), b: b.key, pb: P(b.n) });
  return t("{a} is named in {pa}% of confirmed papers.", { a: a.key, pa: P(a.n) });
}

export function takeFields(fp: Paper[], t: T): string {
  const all = countBy(fp, (p) => p.fld);
  if (!all.length) return t("No field to show for the current filters.");
  const b = all[1];
  const n = all.length === 1 ? t("{n} field appears in all.", { n: fmt(all.length) }) : t("{n} fields appear in all.", { n: fmt(all.length) });
  const lead = b
    ? t("{a} accounts for {pa}% of confirmed papers, followed by {b} ({pb}%).", { a: all[0].key, pa: pct(all[0].n, fp.length), b: b.key, pb: pct(b.n, fp.length) })
    : t("{a} accounts for {pa}% of confirmed papers.", { a: all[0].key, pa: pct(all[0].n, fp.length) });
  return `${lead} ${n}`;
}

export function takeCountries(fp: Paper[], t: T): string {
  const ctys = countBy(fp, (p) => p.cty);
  const withC = fp.filter((p) => p.cty.length).length;
  if (!ctys.length) return t("No country is recorded for the papers that match these filters.");
  const [a, b, c] = ctys;
  const head = t("{a} leads with {n} ({p}% of the {w} papers with a country)", { a: a.key, n: pp(t, a.n), p: pct(a.n, withC), w: fmt(withC) });
  const then = b ? (c ? t(", then {b} and {c}", { b: b.key, c: c.key }) : t(", then {b}", { b: b.key })) : "";
  const tail = ctys.length === 1 ? t("First authors are based in {n} country.", { n: fmt(ctys.length) }) : t("First authors are based in {n} countries.", { n: fmt(ctys.length) });
  return `${head}${then}. ${tail}`;
}

const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export function takeUsage(fp: Paper[], t: T): string {
  const uses = countBy(fp, (p) => p.use);
  if (!uses.length) return t("No type of use to show for the current filters.");
  const [a, b] = uses;
  return b
    ? t("{a} is the most common use ({pa}% of papers), ahead of {b} ({pb}%).", { a: a.key, pa: pct(a.n, fp.length), b: lc(b.key), pb: pct(b.n, fp.length) })
    : t("{a} is the most common use ({pa}% of papers).", { a: a.key, pa: pct(a.n, fp.length) });
}

export function takeCredits(fp: Paper[], t: T): string {
  if (!fp.length) return t("No paper matches the current filters.");
  const cr = fp.filter((p) => p.cat.includes("C")).length;
  const awsFunder = fp.filter((p) => p.fundL.some((x) => /amazon web services|^aws$/i.test(x))).length;
  const base = t("{n} ({p}%) thank AWS for credits or support", { n: pp(t, cr), p: pct(cr, fp.length) });
  return awsFunder ? t("{base}, and {n} list Amazon Web Services among their funders.", { base, n: fmt(awsFunder) }) : `${base}.`;
}

export function takeMethod(rows: Funnel[], t: T): string {
  const sum = (k: keyof Funnel) => rows.reduce((a, r) => a + (r[k] as number), 0);
  const inText = sum("aws_in_body");
  if (!inText) return t("No full text was read for these years.");
  return t("Of {a} full texts that name AWS, {b} ({p}%) show real use; {c} only mention it.", { a: fmt(inText), b: fmt(sum("confirmed")), p: pct(sum("confirmed"), inText), c: fmt(sum("mention_only")) });
}

export const rate = (r: Funnel) => (r.text_read ? r.confirmed / r.text_read : 0);

export function activeCount(f: Filters, y0: number, y1: number) {
  return [f.y0 !== y0 || f.y1 !== y1, !!f.fld, !!f.cty, !!f.svc, !!f.svc2, !!f.od, !!f.oc, !!f.cat, f.strict, ...Object.entries(f.x).filter(([k]) => k !== "q").map(([, v]) => !!v)].filter(Boolean).length;
}

// ---------- pass 7 screens ----------

/** Names of the machine learning and generative AI services (as shown in the data, exact match). */
export const ML_SERVICES = ["SageMaker", "Bedrock", "Rekognition", "Comprehend", "Textract", "Transcribe", "Translate", "Polly", "Lex", "Personalize", "Forecast", "Kendra", "Q"];

export const isOpenDataSvc = (s: string) => /^open data$/i.test(s);

export function takeAwsCredits(fp: Paper[], t: T): string {
  if (!fp.length) return t("No confirmed paper matches the current filters.");
  const cr = fp.filter((p) => p.cat.includes("C"));
  if (!cr.length) return t("None of the {n} confirmed papers that match these filters received AWS credits.", { n: fmt(fp.length) });
  const both = cr.filter((p) => p.cat.includes("U")).length;
  return `${t("{n} ({p}% of {t} confirmed papers) received AWS credits.", { n: pp(t, cr.length), p: pct(cr.length, fp.length), t: fmt(fp.length) })} ${t("{b} of them ({pb}%) also report using AWS.", { b: fmt(both), pb: pct(both, cr.length) })}`;
}

export function takeOpenData(fp: Paper[], t: T): string {
  const od = fp.filter((p) => p.cat.includes("D"));
  if (!od.length) return t("None of the {n} confirmed papers that match these filters used AWS open data.", { n: fmt(fp.length) });
  const named = od.filter((p) => p.od.length);
  const top = countBy(named, (p) => p.od.map((d) => d.slug));
  const nm = new Map(named.flatMap((p) => p.od.map((d) => [d.slug, d.name] as const)));
  const lead = top[0] ? ` ${t("The most named is {name} ({n}).", { name: nm.get(top[0].key) || top[0].key, n: pp(t, top[0].n) })}` : "";
  return `${t("{a} of {b} open-data papers ({p}%) name the dataset they used.", { a: fmt(named.length), b: fmt(od.length), p: pct(named.length, od.length) })}${lead}`;
}

/** Services of one paper that count in the co-usage matrix (no open data, no unspecified AWS). */
export const stackSvc = (p: Paper) => p.svcS.filter((s) => !isOpenDataSvc(s));

export function pairCounts(fp: Paper[], only?: Set<string>): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of fp) {
    const l = stackSvc(p).filter((s) => !only || only.has(s)).sort();
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) m.set(`${l[i]}|${l[j]}`, (m.get(`${l[i]}|${l[j]}`) || 0) + 1);
  }
  return m;
}
export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function takeStack(fp: Paper[], t: T): string {
  const withSvc = fp.filter((p) => stackSvc(p).length);
  if (!withSvc.length) return t("No paper names a specific service under these filters.");
  const multi = withSvc.filter((p) => stackSvc(p).length > 1).length;
  const top = [...pairCounts(withSvc).entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const lead = top ? `${t("{pair} are named together most often, in {n}.", { pair: top[0].replace("|", ` ${t("and")} `), n: pp(t, top[1]) })} ` : "";
  return `${lead}${t("{a} of the {b} papers that name a specific service ({p}%) name two or more.", { a: fmt(multi), b: fmt(withSvc.length), p: pct(multi, withSvc.length) })}`;
}
