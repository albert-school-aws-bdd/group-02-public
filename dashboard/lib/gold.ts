// Gold-set (human check) status, estimated ranges, data releases. Pure helpers, safe on server and client.
import { getLocaleTag } from "./i18n/locale";

export type Interval = [number, number, number]; // value, low, high (Wilson 95 %)
export type GoldCat = { precision: Interval; recall: Interval; tp: number; fp: number; fn: number };
export type Gold =
  | { status: "pending"; note?: string }
  | { status: "scored"; n: number; agreement: number; date: string; categories: Partial<Record<"U" | "D" | "C", GoldCat>>; note?: string; whole_pipeline?: { papers: number; precision: Interval; recall: Interval } };

export type Release = {
  version: string;
  date: string;
  method_version: string;
  candidates: number;
  text_read: number;
  confirmed: number;
  share_read: number;
  gold_set: string;
  note: string;
};

export const GOLD_LABEL: Record<"U" | "D" | "C", string> = { U: "Used AWS", D: "Used AWS open data", C: "Received AWS credits" };

/** Values may arrive as fractions (0.91) or percentages (91): both are shown as a percentage. */
export const asPct = (v: number) => (v <= 1 ? v * 100 : v);
export const pctTxt = (v: number) => `${Math.round(asPct(v))}%`;
export const rangeTxt = (i: Interval) => `${pctTxt(i[0])} (${Math.round(asPct(i[1]))}-${Math.round(asPct(i[2]))}%)`;
const frac = (v: number) => asPct(v) / 100;

export const isScored = (g: Gold): g is Extract<Gold, { status: "scored" }> => g.status === "scored" && !!(g as { categories?: unknown }).categories;

/**
 * Estimated number of papers that really used AWS, given the measured error of the AI reading.
 * low = count x precision_low / recall_high, high = count x precision_high / recall_low.
 */
export function estimatedRange(count: number, c: GoldCat | undefined): [number, number] {
  if (!c || count <= 0) return [count, count];
  const lo = (count * frac(c.precision[1])) / Math.max(0.01, frac(c.recall[2]));
  const hi = (count * frac(c.precision[2])) / Math.max(0.01, frac(c.recall[1]));
  return [Math.min(count, lo), Math.max(count, hi)];
}

/** "9 Nov 2026" from 2026-11-09. */
export function dateTxt(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  if (!m) return iso || "";
  const tag = getLocaleTag();
  try {
    return new Intl.DateTimeFormat(tag === "en-US" ? "en-GB" : tag, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])));
  } catch {
    return iso;
  }
}

const vnum = (v: string) => v.split(".").map((x) => Number(x) || 0);
/** Newest first: by date, then by version number. */
export function sortReleases(rs: Release[]): Release[] {
  return [...rs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : vnum(b.version).reduce((s, x, i) => s || x - (vnum(a.version)[i] || 0), 0)));
}
export const latestRelease = (rs: Release[]): Release =>
  sortReleases(rs)[0] || { version: "0.1", date: "", method_version: "", candidates: 0, text_read: 0, confirmed: 0, share_read: 0, gold_set: "pending", note: "" };

export const sourceLine = (r: Release) => `Source: Research Cloud Footprint, data v${r.version}, ${dateTxt(r.date)}`;

export const DATASET_TITLE = "Research Cloud Footprint: research papers that used AWS, 2016-2026";
