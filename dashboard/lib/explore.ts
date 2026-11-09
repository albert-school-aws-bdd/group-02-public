// Pure helpers for the Explore story: data shape, filters, hash, aggregation.
import { getLocaleTag } from "./i18n/locale";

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
  data_to: string;
  share_read: number;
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
  model: string;
  /** Open datasets named in the passages (open-data papers only). */
  od: { name: string; slug: string }[];
  /** Other cloud providers named in the same AWS passages. */
  oc: string[];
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
    model: clean(r.model ?? r.ai_model ?? r.llm),
    od: ((r.od as { name?: unknown; slug?: unknown }[]) || [])
      .filter((d) => d && typeof d.slug === "string" && typeof d.name === "string")
      .map((d) => ({ name: String(d.name), slug: String(d.slug) })),
    oc: ((r.oc as unknown[]) || []).map(String).filter(Boolean),
    svcS,
    fundL: list(r.fund, /;/),
    instT: list(r.inst, /;/),
    detL: list(r.det, /,/),
    h: "",
  };
  p.h = [p.t, p.s, p.venue, p.fa, p.la, p.faAff, p.fld, p.sub, p.use, p.fund, ...svcS, ...p.cty, ...p.od.map((d) => d.name), p.y].join(" ").toLowerCase();
  return p;
}

// ---------- filters ----------

export type Filters = {
  y0: number;
  y1: number;
  fld: string;
  cty: string;
  svc: string;
  /** A second service the paper must also name (co-usage). */
  svc2: string;
  /** Slug of an AWS open dataset named in the paper. */
  od: string;
  /** Another cloud provider named in the same AWS passages ("any" = at least one). */
  oc: string;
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
  sub: "Subfield",
  edge: "Borderline reason",
};

export const catName = (c: Cat) =>
  ({
    "": "All categories",
    U: "Used AWS",
    D: "Used AWS open data",
    C: "Received AWS credits",
    "D!": "Used AWS open data, not otherwise used",
    "C!": "Received AWS credits only",
  })[c];

export const CAT_DEF: { cls: string; label: string; def: string }[] = [
  { cls: "k-U", label: "Used AWS", def: "The authors ran their own work on AWS services." },
  { cls: "k-D", label: "Used AWS open data", def: "They worked with datasets published on AWS open data, without otherwise using AWS." },
  { cls: "k-C", label: "Received AWS credits", def: "They thank AWS for credits or support, without otherwise using it." },
];

// Plain words for the reasons a case is borderline (the stored codes are never shown).
const EDGE_WORDS: Record<string, string> = {
  amazon_award_or_gift: "Amazon grant, award or gift",
  list_in_setup: "AWS listed among several platforms",
  third_party_platform: "Used through a third-party platform",
  hosting_ack: "Thanks for hosting",
  publishes_open_data: "Publishes data on AWS open data",
  references_window: "Evidence sits near the reference list",
};
export const edgeName = (k: string) => EDGE_WORDS[k] || humanise(k);

export const STRICT_TIP =
  "Borderline cases are papers where our decision relies on a provisional rule, for example an Amazon grant or AWS listed among several platforms. Only clear cases leaves them out.";

export const emptyFilters = (y0: number, y1: number): Filters => ({ y0, y1, fld: "", cty: "", svc: "", svc2: "", od: "", oc: "", cat: "", strict: false, x: {} });

export function isDefault(f: Filters, y0: number, y1: number) {
  return f.y0 === y0 && f.y1 === y1 && !f.fld && !f.cty && !f.svc && !f.svc2 && !f.od && !f.oc && !f.cat && !f.strict && !Object.keys(f.x).some((k) => f.x[k]);
}

// ---------- query string (filters live in the URL of every screen) ----------

const CAT_URL: Record<string, Cat> = { used: "U", data: "D", credits: "C", "data-only": "D!", "credits-only": "C!" };
const CAT_OUT: Record<string, string> = { U: "used", D: "data", C: "credits", "D!": "data-only", "C!": "credits-only" };
export const FILTER_KEYS = ["y", "fl", "c", "s", "s2", "od", "oc", "k", "m", ...Object.keys(X_LABEL).map((k) => `x_${k}`)];

export function toParams(f: Filters, y0: number, y1: number, only?: string[]): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.y0 !== y0 || f.y1 !== y1) sp.set("y", `${f.y0}-${f.y1}`);
  if (!only) {
    if (f.fld) sp.set("fl", f.fld);
    if (f.cty) sp.set("c", f.cty);
    if (f.svc) sp.set("s", f.svc);
    if (f.svc2) sp.set("s2", f.svc2);
    if (f.od) sp.set("od", f.od);
    if (f.oc) sp.set("oc", f.oc);
    if (f.cat) sp.set("k", CAT_OUT[f.cat]);
    if (f.strict) sp.set("m", "clear");
    for (const [k, v] of Object.entries(f.x)) if (v) sp.set(`x_${k}`, v);
  }
  return sp;
}

export function fromParams(sp: { get(k: string): string | null }, y0: number, y1: number): Filters {
  const f = emptyFilters(y0, y1);
  const y = /^(\d{4})-(\d{4})$/.exec(sp.get("y") || "");
  if (y) {
    f.y0 = Math.max(y0, Math.min(y1, +y[1]));
    f.y1 = Math.max(f.y0, Math.min(y1, +y[2]));
  }
  f.fld = sp.get("fl") || "";
  f.cty = sp.get("c") || "";
  f.svc = sp.get("s") || "";
  f.svc2 = sp.get("s2") || "";
  f.od = sp.get("od") || "";
  f.oc = sp.get("oc") || "";
  f.cat = CAT_URL[sp.get("k") || ""] || "";
  f.strict = sp.get("m") === "clear";
  for (const k of Object.keys(X_LABEL)) {
    const v = sp.get(`x_${k}`);
    if (v) f.x[k] = v;
  }
  return f;
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "Nov" for a data_to date such as 2026-11-09. */
export const monthShort = (iso: string) => {
  const m = Math.max(0, Math.min(11, (Number(iso.slice(5, 7)) || 1) - 1));
  try {
    return new Intl.DateTimeFormat(getLocaleTag(), { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, m, 1)));
  } catch {
    return MONTHS[m].slice(0, 3);
  }
};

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
    case "sub":
      return p.sub === v;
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
  if (f.svc2 && !p.svcS.includes(f.svc2)) return false;
  if (f.od && !p.od.some((d) => d.slug === f.od)) return false;
  if (f.oc && (f.oc === "any" ? !p.oc.length : !p.oc.includes(f.oc))) return false;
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
export const fmt = (n: number) => n.toLocaleString(getLocaleTag()).replace(/\u202f/g, "\u00a0"); // normal no-break space: the narrow one is nearly invisible in our font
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
