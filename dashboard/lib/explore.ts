// Pure helpers for the Explore story: data shape, filters, hash, aggregation.

export type Cat = "" | "U" | "D" | "C" | "D!" | "C!";

export type Funnel = {
  y: number;
  candidates: number;
  text_read: number;
  aws_in_body: number;
  only_refs: number;
  ai_read: number;
  confirmed: number;
  used: number;
  open_data: number;
  credits: number;
  mention_only: number;
  awaiting_ai: number;
  not_downloaded: number;
  no_open_text: number;
};

export type Meta = {
  built: string;
  method_version: string;
  totals: Record<string, number>;
  mention_reasons: Record<string, number>;
  sources: string;
  status: string;
};

export type Paper = {
  id: string;
  y: number;
  date: string;
  t: string;
  link: string;
  pdf: string;
  cat: string[];
  conf: string;
  svc: string[];
  s: string;
  sec: string;
  read: string;
  use: string;
  how: string;
  det: string;
  dom: string;
  fld: string;
  sub: string;
  fa: string;
  faAff: string;
  la: string;
  laAff: string;
  cty: string[];
  ctyL: string[];
  inst: string;
  fund: string;
  venue: string;
  edge: string;
  // derived
  svcS: string[];
  fundL: string[];
  instT: string[];
  detL: string[];
  h: string;
};

export const NOT_SPECIFIED = "Not specified";

const clean = (v: unknown) => {
  if (v == null) return "";
  const s = String(v).trim();
  return s === "nan" || s === "None" || s === "NaN" ? "" : s;
};
const list = (v: unknown, sep: RegExp) =>
  clean(v)
    .split(sep)
    .map((x) => x.trim())
    .filter(Boolean);

export const shortSvc = (s: string) => s.replace(/\s*\(.*\)$/, "").replace(/^(Amazon|AWS) /, "");
export const isUnspecifiedSvc = (s: string) => /service not specified/i.test(s);

export function derive(r: Record<string, unknown>): Paper {
  const svc = ((r.svc as string[]) || []).filter((x) => typeof x === "string");
  const svcS = [...new Set(svc.filter((x) => !isUnspecifiedSvc(x)).map(shortSvc))];
  const p: Paper = {
    id: String(r.id),
    y: Number(r.y),
    date: clean(r.date),
    t: clean(r.t),
    link: clean(r.link),
    pdf: clean(r.pdf),
    cat: ((r.cat as string[]) || []).map(String),
    conf: clean(r.conf),
    svc,
    s: clean(r.s),
    sec: clean(r.sec),
    read: clean(r.read),
    use: clean(r.use),
    how: clean(r.how),
    det: clean(r.det),
    dom: clean(r.dom),
    fld: clean(r.fld),
    sub: clean(r.sub),
    fa: clean(r.fa),
    faAff: clean(r.faAff),
    la: clean(r.la),
    laAff: clean(r.laAff),
    cty: ((r.cty as string[]) || []).map(String).filter(Boolean),
    ctyL: ((r.ctyL as string[]) || []).map(String).filter(Boolean),
    inst: clean(r.inst),
    fund: clean(r.fund),
    venue: clean(r.venue),
    edge: clean(r.edge),
    svcS,
    fundL: list(r.fund, /;/),
    instT: list(r.inst, /;/),
    detL: list(r.det, /,/),
    h: "",
  };
  p.h = [p.t, p.s, p.venue, p.fa, p.la, p.faAff, p.fld, p.sub, p.use, p.fund, ...svcS, ...p.cty, p.y].join(" ").toLowerCase();
  return p;
}

// ---------- filters ----------

export type Filters = {
  y0: number;
  y1: number;
  fld: string;
  cty: string;
  svc: string;
  cat: Cat;
  strict: boolean;
  x: Record<string, string>; // refinements set by clicking a chart: q, use, how, det, fund, inst, itype, dom, edge
};

export const X_LABEL: Record<string, string> = {
  q: "Search",
  use: "Type of use",
  how: "How described",
  det: "Detail",
  fund: "Funder",
  inst: "Institution",
  itype: "Institution type",
  dom: "Domain",
  edge: "Edge case",
};

export const catName = (c: Cat) =>
  ({ "": "All categories", U: "Used", D: "Open data", C: "Credits", "D!": "Open data, not used", "C!": "Credits only" })[c];

export const emptyFilters = (y0: number, y1: number): Filters => ({ y0, y1, fld: "", cty: "", svc: "", cat: "", strict: false, x: {} });

export function isDefault(f: Filters, y0: number, y1: number) {
  return f.y0 === y0 && f.y1 === y1 && !f.fld && !f.cty && !f.svc && !f.cat && !f.strict && !Object.keys(f.x).length;
}

const enc = (v: string) => encodeURIComponent(v).replace(/~/g, "%7E");

export function toHash(f: Filters, y0: number, y1: number): string {
  if (isDefault(f, y0, y1)) return "";
  const parts: string[] = [];
  if (f.y0 !== y0 || f.y1 !== y1) parts.push(`y.${f.y0}-${f.y1}`);
  if (f.fld) parts.push(`fl.${enc(f.fld)}`);
  if (f.cty) parts.push(`c.${enc(f.cty)}`);
  if (f.svc) parts.push(`s.${enc(f.svc)}`);
  if (f.cat) parts.push(`k.${f.cat}`);
  if (f.strict) parts.push("m.s");
  for (const [k, v] of Object.entries(f.x)) if (v) parts.push(`x${k}.${enc(v)}`);
  return `#f=${parts.join("~")}`;
}

export function fromHash(hash: string, y0: number, y1: number): Filters | null {
  const m = /^#f=(.*)$/.exec(hash);
  if (!m) return null;
  const f = emptyFilters(y0, y1);
  for (const part of m[1].split("~")) {
    const i = part.indexOf(".");
    if (i < 1) continue;
    const k = part.slice(0, i);
    let v = part.slice(i + 1);
    try {
      v = decodeURIComponent(v);
    } catch {
      continue;
    }
    if (k === "y") {
      const r = /^(\d{4})-(\d{4})$/.exec(v);
      if (r) {
        f.y0 = Math.max(y0, Math.min(y1, +r[1]));
        f.y1 = Math.max(f.y0, Math.min(y1, +r[2]));
      }
    } else if (k === "fl") f.fld = v;
    else if (k === "c") f.cty = v;
    else if (k === "s") f.svc = v;
    else if (k === "k" && ["U", "D", "C", "D!", "C!"].includes(v)) f.cat = v as Cat;
    else if (k === "m") f.strict = v === "s";
    else if (k[0] === "x" && X_LABEL[k.slice(1)]) f.x[k.slice(1)] = v;
  }
  return f;
}

function catOk(p: Paper, c: Cat) {
  switch (c) {
    case "":
      return true;
    case "D!":
      return p.cat.includes("D") && !p.cat.includes("U");
    case "C!":
      return p.cat.includes("C") && !p.cat.includes("U") && !p.cat.includes("D");
    default:
      return p.cat.includes(c);
  }
}

function xOk(p: Paper, k: string, v: string) {
  switch (k) {
    case "q": {
      const toks = v.toLowerCase().split(/\s+/).filter(Boolean);
      return toks.every((t) => p.h.includes(t));
    }
    case "use":
      return p.use === v;
    case "how":
      return p.how === v;
    case "det":
      return p.detL.includes(v);
    case "fund":
      return p.fundL.includes(v);
    case "inst":
      return p.faAff === v;
    case "itype":
      return p.instT.includes(v);
    case "dom":
      return p.dom === v;
    case "edge":
      return p.edge === v;
    default:
      return true;
  }
}

export function matches(p: Paper, f: Filters, skip?: "y"): boolean {
  if (skip !== "y" && (p.y < f.y0 || p.y > f.y1)) return false;
  if (f.fld && p.fld !== f.fld) return false;
  if (f.cty && !p.cty.includes(f.cty)) return false;
  if (f.svc && !p.svcS.includes(f.svc)) return false;
  if (!catOk(p, f.cat)) return false;
  if (f.strict && p.edge !== "") return false;
  for (const [k, v] of Object.entries(f.x)) if (v && !xOk(p, k, v)) return false;
  return true;
}

// ---------- aggregation ----------

export type Count = { key: string; n: number };

/** Number of distinct papers per key, sorted by count then name. */
export function countBy(papers: Paper[], keys: (p: Paper) => string[] | string): Count[] {
  const m = new Map<string, number>();
  for (const p of papers) {
    const k = keys(p);
    const arr = Array.isArray(k) ? [...new Set(k)] : [k];
    for (const x of arr) if (x) m.set(x, (m.get(x) || 0) + 1);
  }
  return [...m.entries()].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n || a.key.localeCompare(b.key));
}

export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
export const fmt = (n: number) => n.toLocaleString("en-US");
export const plural = (n: number, one: string, many = one + "s") => `${fmt(n)} ${n === 1 ? one : many}`;

export function years(y0: number, y1: number) {
  const a: number[] = [];
  for (let y = y0; y <= y1; y++) a.push(y);
  return a;
}

export const humanise = (k: string) => {
  const s = k.replace(/_/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

// ---------- evidence highlighting ----------

export function termRegex(p: Paper): RegExp {
  const names = [...p.svc, ...p.svcS].filter(Boolean).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const base = "Amazon Web Services|AWS|Amazon [A-Z][\\w-]+|EC2|S3|SageMaker|Lambda|Bedrock|Glacier|DynamoDB|Athena";
  return new RegExp(`(${[...names.sort((a, b) => b.length - a.length), base].join("|")})`, "g");
}

// ---------- countries ----------

// Our English names -> names used by the Natural Earth topology in world-atlas.
export const ATLAS_ALIAS: Record<string, string> = {
  "United States": "United States of America",
  "Türkiye": "Turkey",
  "Czech Republic": "Czechia",
  "Democratic Republic of the Congo": "Dem. Rep. Congo",
  "Republic of the Congo": "Congo",
  "North Macedonia": "Macedonia",
  "Bosnia and Herzegovina": "Bosnia and Herz.",
  "Eswatini": "eSwatini",
  "Dominican Republic": "Dominican Rep.",
  "Central African Republic": "Central African Rep.",
  "Equatorial Guinea": "Eq. Guinea",
  "South Sudan": "S. Sudan",
  "Solomon Islands": "Solomon Is.",
  "Western Sahara": "W. Sahara",
  "Cote d'Ivoire": "Côte d'Ivoire",
  "Ivory Coast": "Côte d'Ivoire",
  "Korea, Republic of": "South Korea",
  "Russian Federation": "Russia",
  "Viet Nam": "Vietnam",
  "Brunei Darussalam": "Brunei",
  "Lao People's Democratic Republic": "Laos",
  "Syrian Arab Republic": "Syria",
  "Iran, Islamic Republic of": "Iran",
  "Moldova, Republic of": "Moldova",
  "Tanzania, United Republic of": "Tanzania",
  "Bolivia, Plurinational State of": "Bolivia",
  "Venezuela, Bolivarian Republic of": "Venezuela",
  "Palestine, State of": "Palestine",
  "State of Palestine": "Palestine",
  "Turkey": "Turkey",
};

// Countries too small for the 110 m atlas: drawn as dots (longitude, latitude).
export const DOT_PLACES: Record<string, [number, number]> = {
  Singapore: [103.82, 1.35],
  "Hong Kong": [114.17, 22.32],
  Malta: [14.4, 35.9],
  Bahrain: [50.55, 26.07],
  Mauritius: [57.55, -20.25],
  Maldives: [73.5, 3.2],
  Macao: [113.55, 22.2],
  Barbados: [-59.55, 13.19],
  "Cabo Verde": [-23.6, 15.1],
  Seychelles: [55.45, -4.68],
  Liechtenstein: [9.55, 47.16],
  Monaco: [7.42, 43.74],
  Andorra: [1.6, 42.55],
  Bermuda: [-64.75, 32.3],
  Kosovo: [20.9, 42.6],
  Palau: [134.5, 7.5],
  Samoa: [-172.1, -13.76],
  Tonga: [-175.2, -21.2],
  Comoros: [43.35, -11.65],
  "Sao Tome and Principe": [6.6, 0.3],
  "Trinidad and Tobago": [-61.2, 10.7],
  Cyprus: [33.2, 35.0],
  Luxembourg: [6.1, 49.8],
};
