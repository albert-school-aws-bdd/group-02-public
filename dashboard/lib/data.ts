import fs from "node:fs";
import path from "node:path";

export type Figure = { value: number; label: string };
export type BgPage = { t: string; au: string; s: string };
export type LivePaper = { id: string; t: string; y: number; link: string; s: string };
export type SavedPaper = { id: string; t: string; y: number; link: string };
export type ServiceCount = { name: string; n: number };

type P = {
  id: string;
  y: number;
  t: string;
  s: string;
  link: string;
  svc: string[];
  fa: string | null;
  venue: string | null;
};

const dir = path.join(process.cwd(), "public", "data");
const readJson = <T,>(name: string): T => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")) as T;

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clip = (s: string, n: number) => {
  const c = s.replace(/\s+/g, " ").trim();
  return c.length > n ? c.slice(0, n - 1).trimEnd() + "…" : c;
};

const TERM = /(Amazon Web Services|AWS|Amazon [A-Z][\w-]+|EC2|S3|SageMaker|Lambda|Bedrock)/;

function shuffle<T>(a: T[], rand: () => number) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const shortSvc = (s: string) =>
  s
    .replace(/\s*\(.*\)$/, "")
    .replace(/^(Amazon|AWS) /, "");

export function getLandingData() {
  const meta = readJson<{ totals: { candidates: number; text_read: number; confirmed: number } }>("meta.json");
  const funnel = readJson<{ y: number }[]>("funnel.json");
  const papers = readJson<P[]>("papers.json");

  const years = funnel.map((f) => f.y);
  const y0 = Math.min(...years);
  const y1 = Math.max(...years);
  const rand = mulberry32(20261109);

  const bgPool = shuffle(papers.filter((p) => p.t && p.s), rand);
  const bg: BgPage[] = bgPool.slice(0, 72).map((p) => ({
    t: clip(p.t, 90),
    au: [p.fa ? `${p.fa} et al.` : null, p.venue ? clip(p.venue, 34) : null, p.y].filter(Boolean).join(" · "),
    s: clip(p.s, 150),
  }));

  const live: LivePaper[] = shuffle(
    papers.filter((p) => p.t && p.link && p.s && p.s.length >= 60 && p.s.length <= 210 && TERM.test(p.s)),
    rand,
  )
    .slice(0, 24)
    .map((p) => ({ id: p.id, t: clip(p.t, 110), y: p.y, link: p.link, s: p.s.replace(/\s+/g, " ").trim() }));

  const perYear: number[] = [];
  for (let y = y0; y <= y1; y++) perYear.push(papers.filter((p) => p.y === y).length);

  const count = new Map<string, number>();
  for (const p of papers) for (const s of new Set(p.svc || [])) {
    if (/service not specified/i.test(s)) continue;
    count.set(shortSvc(s), (count.get(shortSvc(s)) || 0) + 1);
  }
  const services: ServiceCount[] = [...count.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, n]) => ({ name, n }));

  const figures: Figure[] = [
    { value: meta.totals.candidates, label: "candidates screened" },
    { value: meta.totals.text_read, label: "full texts read" },
    { value: meta.totals.confirmed, label: "papers confirmed" },
    { value: y1 - y0 + 1, label: `years, ${y0}-${y1}` },
  ];
  return { figures, bg, live, perYear, services, total: papers.length, candidates: meta.totals.candidates, y0, y1 };
}

export function getExploreData() {
  return {
    funnel: readJson<import("./explore").Funnel[]>("funnel.json"),
    meta: readJson<import("./explore").Meta>("meta.json"),
  };
}

export function getGold(): import("./gold").Gold {
  try {
    return readJson<import("./gold").Gold>("gold.json");
  } catch {
    return { status: "pending" };
  }
}
export function getReleases(): import("./gold").Release[] {
  try {
    return readJson<import("./gold").Release[]>("releases.json");
  } catch {
    return [];
  }
}

let raw: Record<string, unknown>[] | null = null;
/** All papers as stored in papers.json (server side, read once per build). */
export function getPapersRaw(): Record<string, unknown>[] {
  return (raw ??= readJson<Record<string, unknown>[]>("papers.json"));
}

export type RefreshState = { last_run: string | null; years_scanned?: number[]; new_works?: number; new_confirmed?: number };
/** Last automatic refresh (written by code/refresh.py). */
export function getRefresh(): RefreshState {
  try {
    return readJson<RefreshState>("refresh.json");
  } catch {
    return { last_run: null };
  }
}

/** Opportunities for AWS (written by code/opportunities.py). */
export function getOpportunities(): import("./opps").Opps | null {
  try {
    return readJson<import("./opps").Opps>("opportunities.json");
  } catch {
    return null;
  }
}
