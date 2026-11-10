// Server side: what a shared view says (headline number, filters in words, a mini chart), for the
// Open Graph image (/api/og) and the page metadata of every screen and filtered view.
import type { Metadata } from "next";
import { getExploreData, getPapersRaw } from "./data";
import { derive, monthShort, FILTER_KEYS, type Paper } from "./explore";
import { viewCore, SCREEN_TITLES, type Sp, type View } from "./viewcore";
export { SCREEN_TITLES };
import { SITE_URL } from "./site";

let all: Paper[] | null = null;
const papers = () => (all ??= getPapersRaw().map(derive));

export type { Sp };
export const spFrom = (r: Record<string, string | string[] | undefined>): Sp => ({ get: (k) => (Array.isArray(r[k]) ? (r[k] as string[])[0] : (r[k] as string | undefined)) ?? null });

export type { View } from "./viewcore";

export function viewOf(screen: string, sp: Sp): View {
  const ps = papers();
  const { funnel, meta } = getExploreData();
  const y0 = Math.min(...funnel.map((r) => r.y));
  const y1 = Math.max(...funnel.map((r) => r.y));
  const dataYear = Number(meta.data_to.slice(0, 4)) || y1;
  return viewCore(screen, sp, ps, y0, y1, dataYear, monthShort(meta.data_to));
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
