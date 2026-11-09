// Compare two of the same kind: two fields, two countries, two services or two year ranges.
import type { T } from "./i18n";
import { countBy, fmt, pct, type Filters, type Paper } from "./explore";

export type Dim = "fl" | "c" | "s" | "y";
export const DIMS: { key: Dim; label: string; noun: string }[] = [
  { key: "fl", label: "Fields", noun: "field" },
  { key: "c", label: "Countries", noun: "country" },
  { key: "s", label: "Services", noun: "service" },
  { key: "y", label: "Year ranges", noun: "year range" },
];
export const isDim = (v: string | null): v is Dim => v === "fl" || v === "c" || v === "s" || v === "y";

/** The filters of one side: the shared filters plus the one thing that differs. */
export function sideFilters(base: Filters, by: Dim, val: string): Filters {
  if (by === "fl") return { ...base, fld: val };
  if (by === "c") return { ...base, cty: val };
  if (by === "s") return { ...base, svc: val };
  const m = /^(\d{4})-(\d{4})$/.exec(val);
  return m ? { ...base, y0: +m[1], y1: +m[2] } : base;
}
/** The same thing as a patch for the links and the hover cards. */
export function sidePatch(by: Dim, val: string): Partial<Omit<Filters, "x">> {
  if (by === "fl") return { fld: val };
  if (by === "c") return { cty: val };
  if (by === "s") return { svc: val };
  const m = /^(\d{4})-(\d{4})$/.exec(val);
  return m ? { y0: +m[1], y1: +m[2] } : {};
}
export const sideLabel = (by: Dim, val: string, dataYear: number, mon: string, t?: T) => {
  if (by !== "y") return val;
  const m = /^(\d{4})-(\d{4})$/.exec(val);
  if (!m) return val;
  const lab = m[1] === m[2] ? m[1] : `${m[1]}-${m[2]}`;
  return +m[2] >= dataYear ? `${lab} (${t ? t("to {mon}", { mon }) : `to ${mon}`})` : lab;
};

/** Two sides to start from: the two largest of that kind, or the first and the second half of the years. */
export function defaultSides(papers: Paper[], by: Dim, y0: number, y1: number): [string, string] {
  if (by === "y") {
    const mid = y0 + Math.floor((y1 - y0 + 1) / 2) - 1;
    return [`${y0}-${mid}`, `${mid + 1}-${y1}`];
  }
  const keys = by === "fl" ? (p: Paper) => p.fld : by === "c" ? (p: Paper) => p.cty : (p: Paper) => p.svcS;
  const top = countBy(papers, keys);
  return [top[0]?.key || "", top[1]?.key || ""];
}

export type SideStats = {
  label: string;
  n: number;
  used: number;
  od: number;
  cr: number;
  svc: { key: string; n: number }[];
};

export function statsOf(label: string, fp: Paper[]): SideStats {
  return {
    label,
    n: fp.length,
    used: fp.filter((p) => p.cat.includes("U")).length,
    od: fp.filter((p) => p.cat.includes("D")).length,
    cr: fp.filter((p) => p.cat.includes("C")).length,
    svc: countBy(fp, (p) => p.svcS),
  };
}

/** A computed sentence: the sizes, the share that used AWS, and the biggest gap in the services named. Every share carries its denominator. */
export function takeCompare(a: SideStats, b: SideStats, fa: Paper[], fb: Paper[], t: T): string {
  if (!a.n && !b.n) return t("No confirmed paper matches either side.");
  if (!a.n || !b.n) return t("{a} has {n} confirmed papers; {b} has none, so there is nothing to compare.", { a: a.n ? a.label : b.label, n: fmt(a.n || b.n), b: a.n ? b.label : a.label });
  const out: string[] = [t("{a}: {na} confirmed papers. {b}: {nb}.", { a: a.label, na: fmt(a.n), b: b.label, nb: fmt(b.n) })];
  out.push(t("The share that used AWS itself is {pa}% ({ua} of {na}) against {pb}% ({ub} of {nb}).", { pa: pct(a.used, a.n), ua: fmt(a.used), na: fmt(a.n), pb: pct(b.used, b.n), ub: fmt(b.used), nb: fmt(b.n) }));
  const names = new Set([...a.svc.slice(0, 8), ...b.svc.slice(0, 8)].map((x) => x.key));
  const ca = new Map(a.svc.map((x) => [x.key, x.n]));
  const cb = new Map(b.svc.map((x) => [x.key, x.n]));
  let best: { k: string; pa: number; pb: number; d: number } | null = null;
  for (const k of names) {
    const pa = ((ca.get(k) || 0) / a.n) * 100;
    const pb = ((cb.get(k) || 0) / b.n) * 100;
    const d = Math.abs(pa - pb);
    if (!best || d > best.d) best = { k, pa, pb, d };
  }
  if (best && best.d >= 5)
    out.push(t("The widest gap is {k}: named in {pa}% of the papers of {a} ({ca} of {na}) against {pb}% for {b} ({cb} of {nb}).", { k: best.k, pa: Math.round(best.pa), a: a.label, ca: fmt(ca.get(best.k) || 0), na: fmt(a.n), pb: Math.round(best.pb), b: b.label, cb: fmt(cb.get(best.k) || 0), nb: fmt(b.n) }));
  else out.push(t("The services named are used in similar proportions on both sides."));
  void fa;
  void fb;
  return out.join(" ");
}
