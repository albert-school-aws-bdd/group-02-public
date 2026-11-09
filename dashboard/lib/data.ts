import fs from "node:fs";
import path from "node:path";

export type Figure = { value: number; label: string; note?: string };
export type BgPage = { t: string; s: string };

const dir = path.join(process.cwd(), "public", "data");
const readJson = <T,>(name: string): T =>
  JSON.parse(fs.readFileSync(path.join(dir, name), "utf8").replace(/:NaN\b/g, ":null")) as T; // papers.json may hold bare NaN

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

export function getLandingData() {
  const meta = readJson<{ totals: { candidates: number; text_read: number; confirmed: number } }>("meta.json");
  const funnel = readJson<{ y: number }[]>("funnel.json");
  const papers = readJson<{ t: string; s: string }[]>("papers.json");

  const years = funnel.map((f) => f.y);
  const y0 = Math.min(...years);
  const y1 = Math.max(...years);

  const rand = mulberry32(20261109);
  const pool = papers.filter((p) => p.t && p.s);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const bg: BgPage[] = pool.slice(0, 154).map((p) => ({ t: clip(p.t, 80), s: clip(p.s, 150) }));

  const figures: Figure[] = [
    { value: meta.totals.candidates, label: "candidates screened" },
    { value: meta.totals.text_read, label: "full texts read" },
    { value: meta.totals.confirmed, label: "papers confirmed" },
    { value: y1 - y0 + 1, label: "years covered", note: `${y0} to ${y1}` },
  ];
  return { figures, bg, total: papers.length, candidates: meta.totals.candidates, y0, y1 };
}
