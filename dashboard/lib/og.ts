// Server side: what a shared view says (headline number, filters in words, a mini chart), for the
// Open Graph image (/api/og) and the page metadata of every screen and filtered view.
import type { Metadata } from "next";
import { getExploreData, getPapersRaw } from "./data";
import { countBy, derive, monthShort, fromParams, matches, FILTER_KEYS, X_LABEL, catName, edgeName, type Paper } from "./explore";
import { SITE_URL } from "./site";
import { defaultSides, isDim, sideFilters, sideLabel } from "./compare";

export const SCREEN_TITLES: Record<string, string> = {
  growth: "Growth",
  services: "Services",
  fields: "Fields",
  countries: "Countries and institutions",
  usage: "What AWS is used for",
  funding: "Credits and funding",
  method: "Method and coverage",
  papers: "Papers",
  credits: "AWS credits",
  "open-data": "AWS open data",
  stack: "Services used together",
  compare: "Compare",
  check: "Check a paper",
  home: "Research Cloud Footprint",
};

let all: Paper[] | null = null;
const papers = () => (all ??= getPapersRaw().map(derive));

export type Sp = { get(k: string): string | null };
export const spFrom = (r: Record<string, string | string[] | undefined>): Sp => ({ get: (k) => (Array.isArray(r[k]) ? (r[k] as string[])[0] : (r[k] as string | undefined)) ?? null });

export type View = {
  screen: string;
  title: string;
  count: number;
  total: number;
  filters: string[];
  chart: { kind: "years" | "bars"; rows: { label: string; n: number; part?: boolean }[] };
  y0: number;
  y1: number;
  /** Replaces the big number (the compare view shows two). */
  headline?: string;
  unit?: string;
};

export function viewOf(screen: string, sp: Sp): View {
  const ps = papers();
  const { funnel, meta } = getExploreData();
  const y0 = Math.min(...funnel.map((r) => r.y));
  const y1 = Math.max(...funnel.map((r) => r.y));
  const dataYear = Number(meta.data_to.slice(0, 4)) || y1;
  const f0 = fromParams(sp, y0, y1);
  const f = screen === "method" ? { ...fromParams(new URLSearchParams(), y0, y1), y0: f0.y0, y1: f0.y1 } : f0;
  const fp = ps.filter((p) => matches(p, f));
  if (screen === "compare") {
    const by = isDim(sp.get("by")) ? (sp.get("by") as "fl" | "c" | "s" | "y") : "fl";
    const base = { ...f, x: { ...f.x } };
    if (by === "fl") base.fld = "";
    if (by === "c") base.cty = "";
    if (by === "s") base.svc = "";
    if (by === "y") {
      base.y0 = y0;
      base.y1 = y1;
    }
    const dflt = defaultSides(ps.filter((p) => matches(p, base)), by, y0, y1);
    const a = sp.get("a") || dflt[0];
    const b = sp.get("b") || dflt[1];
    const mon = monthShort(meta.data_to);
    const la = sideLabel(by, a, dataYear, mon);
    const lb = sideLabel(by, b, dataYear, mon);
    const na = ps.filter((p) => matches(p, sideFilters(base, by, a))).length;
    const nb = ps.filter((p) => matches(p, sideFilters(base, by, b))).length;
    return { screen, title: "Compare", count: na + nb, total: ps.length, filters: [`${la} against ${lb}`], chart: { kind: "bars", rows: [{ label: la, n: na }, { label: lb, n: nb }] }, y0: f.y0, y1: f.y1, headline: `${na.toLocaleString("en-US")} vs ${nb.toLocaleString("en-US")}`, unit: "confirmed papers each" };
  }
  const dsName = new Map(ps.flatMap((p) => p.od.map((d) => [d.slug, d.name] as const)));
  const words: string[] = [];
  if (f.y0 !== y0 || f.y1 !== y1) words.push(f.y0 === f.y1 ? String(f.y0) : `${f.y0}-${f.y1}`);
  if (f.fld) words.push(f.fld);
  if (f.cty) words.push(f.cty);
  if (f.svc) words.push(f.svc);
  if (f.svc2) words.push(`also ${f.svc2}`);
  if (f.od) words.push(`dataset ${dsName.get(f.od) || f.od}`);
  if (f.oc) words.push(f.oc === "any" ? "names another cloud" : `also names ${f.oc}`);
  if (f.cat) words.push(catName(f.cat));
  if (f.strict) words.push("only clear cases");
  for (const [k, v] of Object.entries(f.x)) if (v) words.push(`${X_LABEL[k]}: ${k === "edge" ? edgeName(v) : v}`);

  let chart: View["chart"];
  const top = (keys: (p: Paper) => string[] | string, n = 6) => countBy(fp, keys).slice(0, n).map((c) => ({ label: c.key, n: c.n }));
  if (screen === "services" || screen === "stack") chart = { kind: "bars", rows: top((p) => p.svcS) };
  else if (screen === "fields") chart = { kind: "bars", rows: top((p) => p.fld) };
  else if (screen === "countries") chart = { kind: "bars", rows: top((p) => p.cty) };
  else if (screen === "usage") chart = { kind: "bars", rows: top((p) => p.use) };
  else if (screen === "funding") chart = { kind: "bars", rows: top((p) => p.fundL) };
  else {
    const rows: { label: string; n: number; part?: boolean }[] = [];
    for (let y = f.y0; y <= f.y1; y++) rows.push({ label: String(y), n: fp.filter((p) => p.y === y).length, part: y === dataYear });
    chart = { kind: "years", rows };
  }
  return { screen, title: SCREEN_TITLES[screen] || "Research Cloud Footprint", count: fp.length, total: ps.length, filters: words, chart, y0: f.y0, y1: f.y1 };
}

/** The query string of the filters only (the same keys the screens use), for the image link. */
export function filterQuery(sp: Sp): string {
  const q = new URLSearchParams();
  for (const k of FILTER_KEYS) {
    const v = sp.get(k);
    if (v) q.set(k, v);
  }
  return q.toString();
}

/** Page metadata for a screen, with an Open Graph image that reflects the filters in the link. */
export function viewMetadata(screen: string, sp: Sp): Metadata {
  const v = viewOf(screen, sp);
  const fq = filterQuery(sp);
  const img = `${SITE_URL}/api/og?screen=${encodeURIComponent(screen)}${fq ? `&${fq}` : ""}`;
  const filt = v.filters.length ? ` Filters: ${v.filters.join(", ")}.` : "";
  const title = `${v.title}${v.filters.length ? ` · ${v.filters.join(" · ")}` : ""} · Cloud Footprint`;
  const description =
    screen === "compare"
      ? `${v.filters[0]}: ${v.headline} confirmed papers. Same charts, same scales, every number traced to a sentence, a link and the date it was read.`
      : screen === "method"
      ? "How we count: the full texts read, the AI reading and the rules, with every number traced to a sentence, a link and the date it was read."
      : `${v.count.toLocaleString("en-US")} of ${v.total.toLocaleString("en-US")} confirmed papers that used AWS.${filt} Every number is traced to a sentence, a link and the date it was read.`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website", siteName: "Research Cloud Footprint", images: [{ url: img, width: 1200, height: 630, alt: `${v.title}: ${v.count} confirmed papers` }] },
    twitter: { card: "summary_large_image", title, description, images: [img] },
  };
}
