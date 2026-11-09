// One-line takeaways, computed from the data. Used by the hub (all papers) and by every screen (filtered papers).
import { countBy, fmt, pct, plural, type Filters, type Funnel, type Paper } from "./explore";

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

export function takeGrowth(fp: Paper[], y0: number, y1: number, dataYear: number, mon: string): string {
  if (!fp.length) return "No confirmed paper matches the current filters.";
  const rows = yearRows(fp, y0, y1).filter((r) => r.n > 0);
  const first = rows[0];
  const full = rows.filter((r) => r.y < dataYear);
  const part = rows.find((r) => r.y === dataYear);
  const lastFull = full[full.length - 1];
  const tail = part ? ` ${dataYear} (to ${mon}) is a partial year: ${fmt(part.n)} so far.` : "";
  if (!lastFull || first.y === lastFull.y) {
    return part && !lastFull ? `${plural(part.n, "confirmed paper")} so far in ${dataYear} (to ${mon}), a partial year.` : `${plural(fp.length, "confirmed paper")} in ${first.y}.${tail}`;
  }
  return `${plural(fp.length, "confirmed paper")}: from ${fmt(first.n)} in ${first.y} to ${fmt(lastFull.n)} in ${lastFull.y}.${tail}`;
}

export function takeServices(fp: Paper[]): string {
  const top = countBy(fp, (p) => p.svcS).slice(0, 3);
  if (!top.length) return "No service is named in the papers that match these filters.";
  const a = top[0], b = top[1], c = top[2];
  return `${a.key} is named in ${pct(a.n, fp.length)}% of confirmed papers${b ? `, ${b.key} in ${pct(b.n, fp.length)}%` : ""}${c ? ` and ${c.key} in ${pct(c.n, fp.length)}%` : ""}.`;
}

export function takeFields(fp: Paper[]): string {
  const all = countBy(fp, (p) => p.fld);
  if (!all.length) return "No field to show for the current filters.";
  const b = all[1];
  return `${all[0].key} accounts for ${pct(all[0].n, fp.length)}% of confirmed papers${b ? `, followed by ${b.key} (${pct(b.n, fp.length)}%)` : ""}. ${plural(all.length, "field")} appear in all.`;
}

export function takeCountries(fp: Paper[]): string {
  const ctys = countBy(fp, (p) => p.cty);
  const withC = fp.filter((p) => p.cty.length).length;
  if (!ctys.length) return "No country is recorded for the papers that match these filters.";
  const [a, b, c] = ctys;
  return `${a.key} leads with ${plural(a.n, "paper")} (${pct(a.n, withC)}% of the ${fmt(withC)} papers with a country)${b ? `, then ${b.key}${c ? ` and ${c.key}` : ""}` : ""}. First authors are based in ${plural(ctys.length, "country", "countries")}.`;
}

const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export function takeUsage(fp: Paper[]): string {
  const uses = countBy(fp, (p) => p.use);
  if (!uses.length) return "No type of use to show for the current filters.";
  const [a, b] = uses;
  return `${a.key} is the most common use (${pct(a.n, fp.length)}% of papers)${b ? `, ahead of ${lc(b.key)} (${pct(b.n, fp.length)}%)` : ""}.`;
}

export function takeCredits(fp: Paper[]): string {
  if (!fp.length) return "No paper matches the current filters.";
  const cr = fp.filter((p) => p.cat.includes("C")).length;
  const awsFunder = fp.filter((p) => p.fundL.some((x) => /amazon web services|^aws$/i.test(x))).length;
  return `${plural(cr, "paper")} (${pct(cr, fp.length)}%) thank AWS for credits or support${awsFunder ? `, and ${fmt(awsFunder)} list Amazon Web Services among their funders` : ""}.`;
}

export function takeMethod(rows: Funnel[]): string {
  const sum = (k: keyof Funnel) => rows.reduce((a, r) => a + (r[k] as number), 0);
  const inText = sum("aws_in_body");
  if (!inText) return "No full text was read for these years.";
  return `Of ${fmt(inText)} full texts that name AWS, ${fmt(sum("confirmed"))} (${pct(sum("confirmed"), inText)}%) show real use; ${fmt(sum("mention_only"))} only mention it.`;
}

export const rate = (r: Funnel) => (r.text_read ? r.confirmed / r.text_read : 0);

export function activeCount(f: Filters, y0: number, y1: number) {
  return [f.y0 !== y0 || f.y1 !== y1, !!f.fld, !!f.cty, !!f.svc, !!f.svc2, !!f.od, !!f.oc, !!f.cat, f.strict, ...Object.entries(f.x).filter(([k]) => k !== "q").map(([, v]) => !!v)].filter(Boolean).length;
}

// ---------- pass 7 screens ----------

/** Names of the machine learning and generative AI services (as shown in the data, exact match). */
export const ML_SERVICES = ["SageMaker", "Bedrock", "Rekognition", "Comprehend", "Textract", "Transcribe", "Translate", "Polly", "Lex", "Personalize", "Forecast", "Kendra", "Q"];

export const isOpenDataSvc = (s: string) => /^open data$/i.test(s);

export function takeAwsCredits(fp: Paper[]): string {
  if (!fp.length) return "No confirmed paper matches the current filters.";
  const cr = fp.filter((p) => p.cat.includes("C"));
  if (!cr.length) return `None of the ${fmt(fp.length)} confirmed papers that match these filters received AWS credits.`;
  const both = cr.filter((p) => p.cat.includes("U")).length;
  return `${plural(cr.length, "paper")} (${pct(cr.length, fp.length)}% of ${fmt(fp.length)} confirmed papers) received AWS credits. ${fmt(both)} of them (${pct(both, cr.length)}%) also report using AWS.`;
}

export function takeOpenData(fp: Paper[]): string {
  const od = fp.filter((p) => p.cat.includes("D"));
  if (!od.length) return `None of the ${fmt(fp.length)} confirmed papers that match these filters used AWS open data.`;
  const named = od.filter((p) => p.od.length);
  const top = countBy(named, (p) => p.od.map((d) => d.slug));
  const nm = new Map(named.flatMap((p) => p.od.map((d) => [d.slug, d.name] as const)));
  const lead = top[0] ? ` The most named is ${nm.get(top[0].key) || top[0].key} (${plural(top[0].n, "paper")}).` : "";
  return `${fmt(named.length)} of ${fmt(od.length)} open-data papers (${pct(named.length, od.length)}%) name the dataset they used.${lead}`;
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

export function takeStack(fp: Paper[]): string {
  const withSvc = fp.filter((p) => stackSvc(p).length);
  if (!withSvc.length) return "No paper names a specific service under these filters.";
  const multi = withSvc.filter((p) => stackSvc(p).length > 1).length;
  const top = [...pairCounts(withSvc).entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const lead = top ? `${top[0].replace("|", " and ")} are named together most often, in ${plural(top[1], "paper")}. ` : "";
  return `${lead}${fmt(multi)} of the ${fmt(withSvc.length)} papers that name a specific service (${pct(multi, withSvc.length)}%) name two or more.`;
}
