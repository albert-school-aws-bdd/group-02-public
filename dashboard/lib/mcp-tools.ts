// Server-side data layer and tool logic for the MCP endpoint. Reads only public/data/{papers,funnel,meta}.json.
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { catName, countBy, derive, edgeName, emptyFilters, matches, type Filters, type Funnel, type Meta, type Paper } from "./explore";
import { SITE_URL } from "./site";
import { dateTxt, isScored, latestRelease, rangeTxt, type Gold, type Release } from "./gold";

const read = <T,>(name: string): T => JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/data", name), "utf8")) as T;

type Store = { papers: Paper[]; funnel: Funnel[]; meta: Meta; y0: number; y1: number; dataYear: number; withCountry: number };
const readOr = <T,>(name: string, fallback: T): T => {
  try {
    return read<T>(name);
  } catch {
    return fallback;
  }
};
const gold = (): Gold => readOr<Gold>("gold.json", { status: "pending" });
const release = (): Release => latestRelease(readOr<Release[]>("releases.json", []));

let store: Store | null = null;
export function data(): Store {
  if (store) return store;
  const papers = read<Record<string, unknown>[]>("papers.json").map(derive);
  const funnel = read<Funnel[]>("funnel.json");
  const meta = read<Meta>("meta.json");
  const ys = funnel.map((f) => f.y);
  store = {
    papers,
    funnel,
    meta,
    y0: Math.min(...ys),
    y1: Math.max(...ys),
    dataYear: Number(meta.data_to.slice(0, 4)) || Math.max(...ys),
    withCountry: papers.filter((p) => p.cty.length).length,
  };
  return store;
}

// ---------- shared helpers ----------

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const catWords = (p: Paper) => p.cat.map((c) => catName(c as "U" | "D" | "C"));
const pageUrl = (id: string) => `${SITE_URL}/papers/${encodeURIComponent(id)}`;
const partialNote = (s: Store) =>
  `${s.dataYear} is a partial year (data to ${s.meta.data_to}, indexing lags): do not read ${s.dataYear - 1} to ${s.dataYear} as a decline.`;

const CAT_CODE = { used: "U", open_data: "D", credits: "C" } as const;

export const filterShape = {
  year_from: z.number().int().min(2000).max(2100).optional().describe("First publication year to include (2016 to the current year)."),
  year_to: z.number().int().min(2000).max(2100).optional().describe("Last publication year to include."),
  field: z.string().trim().max(80).optional().describe('Research field, e.g. "Medicine" or "Computer Science". Case-insensitive.'),
  country: z.string().trim().max(80).optional().describe('Country of the first author, e.g. "Germany".'),
  service: z.string().trim().max(80).optional().describe('AWS service, e.g. "EC2", "S3", "SageMaker", "Batch", "Bedrock".'),
  category: z.enum(["used", "open_data", "credits"]).optional().describe("used = ran work on AWS; open_data = used AWS open data; credits = thanks AWS for credits."),
  other_cloud: z.string().trim().max(60).optional().describe('Another cloud provider named in the same AWS passages: "Microsoft Azure", "Google Cloud", "IBM Cloud", "Oracle Cloud", "Alibaba Cloud" or "DigitalOcean" (also "azure", "gcp"). Not a market share: only papers that mention AWS were collected.'),
  open_dataset: z.string().trim().max(120).optional().describe('AWS open dataset named in the paper, by registry slug (e.g. "noaa-nexrad") or name (e.g. "NOAA NEXRAD weather radar"). Only open-data papers name datasets.'),
  clear_only: z.boolean().optional().describe("true = leave out borderline cases (decision relies on a provisional rule)."),
};
const filterZ = z.object(filterShape);
type FilterIn = z.infer<typeof filterZ>;

function resolve(value: string | undefined, vocab: string[], norm: (s: string) => string = (s) => s.toLowerCase().trim()): { v: string; unknown?: string[] } {
  if (!value) return { v: "" };
  const n = norm(value);
  const exact = vocab.find((x) => norm(x) === n);
  if (exact) return { v: exact };
  const part = vocab.filter((x) => norm(x).includes(n) || (n.length > 3 && n.includes(norm(x))));
  if (part.length === 1) return { v: part[0] };
  return { v: "\u0000", unknown: (part.length ? part : vocab).slice(0, 12) };
}

function buildFilters(i: FilterIn & { query?: string }, s: Store): { f: Filters; warnings: string[] } {
  const f = emptyFilters(s.y0, s.y1);
  const warnings: string[] = [];
  if (i.year_from != null) f.y0 = Math.max(s.y0, i.year_from);
  if (i.year_to != null) f.y1 = Math.min(s.y1, i.year_to);
  if (f.y0 > f.y1) warnings.push(`Year range ${i.year_from ?? s.y0}-${i.year_to ?? s.y1} is outside ${s.y0}-${s.y1} or inverted; no paper can match.`);
  const fields = countBy(s.papers, (p) => p.fld).map((c) => c.key);
  const countries = countBy(s.papers, (p) => p.cty).map((c) => c.key);
  const services = countBy(s.papers, (p) => p.svcS).map((c) => c.key);
  const strip = (x: string) => x.toLowerCase().replace(/^(amazon|aws)\s+/, "").trim();
  for (const [name, val, vocab, set, norm] of [
    ["field", i.field, fields, (v: string) => (f.fld = v), undefined],
    ["country", i.country, countries, (v: string) => (f.cty = v), undefined],
    ["service", i.service, services, (v: string) => (f.svc = v), strip],
  ] as const) {
    const r = resolve(val, vocab, norm);
    set(r.v);
    if (r.unknown) warnings.push(`No ${name} named "${val}". Closest known values: ${r.unknown.join(", ")}.`);
  }
  if (i.open_dataset) {
    const ds = [...new Map(s.papers.flatMap((p) => p.od.map((d) => [d.slug, d] as const))).values()];
    const n = i.open_dataset.toLowerCase().trim();
    const hit = ds.find((d) => d.slug.toLowerCase() === n || d.name.toLowerCase() === n) || (ds.filter((d) => d.slug.toLowerCase().includes(n) || d.name.toLowerCase().includes(n)).length === 1 ? ds.filter((d) => d.slug.toLowerCase().includes(n) || d.name.toLowerCase().includes(n))[0] : undefined);
    if (hit) f.od = hit.slug;
    else {
      f.od = "\u0000";
      warnings.push(`No open dataset named "${i.open_dataset}". Known datasets (slug): ${ds.slice(0, 15).map((d) => `${d.name} (${d.slug})`).join(", ")}${ds.length > 15 ? `, and ${ds.length - 15} more` : ""}.`);
    }
  }
  if (i.other_cloud) {
    const clouds = [...new Set(s.papers.flatMap((p) => p.oc))];
    const n = i.other_cloud.toLowerCase().replace("gcp", "google cloud").trim();
    const hit = clouds.find((c) => c.toLowerCase() === n || c.toLowerCase().includes(n));
    if (hit) f.oc = hit;
    else {
      f.oc = "\u0000";
      warnings.push(`No other cloud named "${i.other_cloud}". Known values: ${clouds.join(", ")}.`);
    }
  }
  if (i.category) f.cat = CAT_CODE[i.category];
  if (i.clear_only) f.strict = true;
  if (i.query?.trim()) f.x = { q: i.query.trim() };
  return { f, warnings };
}

export const appliedFilters = (i: FilterIn & { query?: string }) =>
  Object.fromEntries(Object.entries(i).filter(([, v]) => v !== undefined && v !== "" && v !== false));

function card(p: Paper, evidenceMax = 600) {
  return {
    id: p.id,
    year: p.y,
    title: clip(p.t, 300),
    venue: p.venue || null,
    categories: catWords(p),
    services: p.svcS,
    field: p.fld || null,
    first_author_country: p.cty[0] || null,
    evidence_sentence: clip(p.s, evidenceMax),
    evidence_section: p.sec || null,
    paper_link: p.link || null,
    text_read_link: p.pdf || null,
    date_read: p.read || null,
    confidence: p.conf || null,
    borderline_reason: p.edge ? edgeName(p.edge) : null,
    open_datasets: p.od.map((d) => ({ name: d.name, slug: d.slug, registry_url: `https://registry.opendata.aws/${d.slug}/` })),
    other_clouds_named_in_same_passages: p.oc,
    page_url: pageUrl(p.id),
  };
}

// ---------- tools ----------

export function searchPapers(i: FilterIn & { query?: string; limit?: number }) {
  const s = data();
  const { f, warnings } = buildFilters(i, s);
  const limit = Math.min(50, Math.max(1, i.limit ?? 10));
  const hit = s.papers.filter((p) => matches(p, f));
  const q = (i.query || "").toLowerCase().split(/\s+/).filter(Boolean);
  const rank = { High: 0, Medium: 1, Low: 2 } as Record<string, number>;
  const score = (p: Paper) => (q.length && q.every((k) => p.t.toLowerCase().includes(k)) ? 0 : 1);
  hit.sort((a, b) => score(a) - score(b) || (rank[a.conf] ?? 3) - (rank[b.conf] ?? 3) || b.y - a.y || a.id.localeCompare(b.id));
  return {
    total_matches: hit.length,
    returned: Math.min(limit, hit.length),
    denominator: `${s.papers.length} confirmed papers (${s.y0}-${s.y1})`,
    filters_applied: appliedFilters(i),
    warnings,
    notes: [partialNote(s), "Every paper carries the verbatim evidence sentence, the paper link, the link to the open text that was read, and the date it was read."],
    papers: hit.slice(0, limit).map((p) => card(p)),
  };
}

export function getPaper(id: string) {
  const s = data();
  const wanted = id.trim().replace(/^https?:\/\/openalex\.org\//i, "");
  const p = s.papers.find((x) => x.id.toLowerCase() === wanted.toLowerCase());
  if (!p) return null;
  return {
    ...card(p, 1500),
    subfield: p.sub || null,
    domain: p.dom || null,
    published: p.date || null,
    type_of_use: p.use || null,
    how_described: p.how || null,
    details: p.det || null,
    evidence_section_note: "evidence_section tells where in the paper the sentence was found (e.g. body, methods, acknowledgements).",
    first_author: p.fa || null,
    first_author_affiliation: p.faAff || null,
    last_author: p.la || null,
    last_author_affiliation: p.laAff || null,
    author_countries: p.cty,
    institution_type: p.instT,
    funders: p.fundL,
    ai_model: p.model || "not recorded",
    method_version: s.meta.method_version,
  };
}

type Group = { label: string; keys: (p: Paper) => string[]; denom: string; overAll?: boolean };
const GROUPS: Record<string, Group> = {
  year: { label: "publication year", keys: (p: Paper) => [String(p.y)], denom: "all matching papers" },
  service: { label: "AWS service named in the evidence", keys: (p: Paper) => p.svcS, denom: "matching papers that name a specific service" },
  field: { label: "research field", keys: (p: Paper) => (p.fld ? [p.fld] : []), denom: "matching papers with a field" },
  country: { label: "country of the first author", keys: (p: Paper) => p.cty, denom: "matching papers with a first-author country" },
  type_of_use: { label: "type of use", keys: (p: Paper) => (p.use ? [p.use] : []), denom: "matching papers with a type of use" },
  institution_type: { label: "institution type of the first author", keys: (p: Paper) => p.instT, denom: "matching papers with an institution type" },
  open_dataset: { label: "AWS open dataset named in the passages", keys: (p: Paper) => p.od.map((d) => d.name), denom: "matching papers that name an open dataset" },
  other_cloud: { label: "other cloud provider named in the same AWS passages", keys: (p: Paper) => p.oc, denom: "all matching papers (share of papers whose AWS passages also name the provider)", overAll: true },
};
export type GroupBy = "year" | "service" | "field" | "country" | "type_of_use" | "institution_type" | "open_dataset" | "other_cloud";
export const groupKeys = Object.keys(GROUPS) as [GroupBy, ...GroupBy[]];

export function stats(i: FilterIn & { group_by: GroupBy; query?: string; limit?: number }) {
  const s = data();
  const { f, warnings } = buildFilters(i, s);
  const g = GROUPS[i.group_by];
  const hit = s.papers.filter((p) => matches(p, f));
  const withKey = hit.filter((p) => g.keys(p).length);
  const limit = Math.min(50, Math.max(1, i.limit ?? 25));
  const denomN = g.overAll ? hit.length : withKey.length;
  const share = (n: number) => (denomN ? Math.round((n / denomN) * 1000) / 10 : 0);
  let rows = countBy(hit, g.keys);
  if (i.group_by === "year") rows = rows.sort((a, b) => Number(a.key) - Number(b.key));
  const onlyYears = !f.fld && !f.cty && !f.svc && !f.cat && !f.strict && !Object.keys(f.x).length;
  const out = rows.slice(0, limit).map((r) => {
    const ex = hit.filter((p) => g.keys(p).includes(r.key)).sort((a, b) => (a.conf === "High" ? 0 : 1) - (b.conf === "High" ? 0 : 1))[0];
    const row: Record<string, unknown> = {
      [i.group_by]: r.key,
      papers: r.n,
      share_percent: share(r.n),
    };
    if (i.group_by === "open_dataset") {
      const slug = hit.flatMap((p) => p.od).find((d) => d.name === r.key)?.slug;
      if (slug) row.registry_url = `https://registry.opendata.aws/${slug}/`;
    }
    if (i.group_by === "year") {
      const fu = s.funnel.find((x) => String(x.y) === r.key);
      if (fu) {
        row.full_texts_read = fu.text_read;
        if (onlyYears) row.confirmed_per_full_text_read = fu.text_read ? Math.round((fu.confirmed / fu.text_read) * 1000) / 1000 : null;
        if (fu.y === s.dataYear) row.partial_year = true;
      }
    }
    if (rows.indexOf(r) < 12 && ex)
      row.example = { id: ex.id, title: clip(ex.t, 160), evidence_sentence: clip(ex.s, 320), paper_link: ex.link || null, page_url: pageUrl(ex.id) };
    return row;
  });
  const notes = [partialNote(s)];
  if (["service", "country", "institution_type", "open_dataset"].includes(i.group_by)) notes.push("A paper can have several values, so shares can add up to more than 100 percent.");
  if (i.group_by === "other_cloud") notes.push("Providers are named in the same passages as AWS. This is not a market share: only papers that mention AWS were collected. A paper can name several providers.");
  if (i.group_by === "open_dataset") notes.push("Only open-data papers can name a dataset, and not all do: papers that use AWS open data without naming the dataset are not counted here.");
  if (i.group_by === "year") notes.push("confirmed_per_full_text_read is the comparable rate across years; counts per year follow how many full texts were read.");
  return {
    group_by: i.group_by,
    grouped_by: g.label,
    matching_papers: hit.length,
    denominator: { papers: denomN, meaning: g.denom },
    filters_applied: appliedFilters(i),
    warnings,
    notes,
    rows: out,
    truncated: rows.length > limit ? `${rows.length - limit} more rows not shown` : undefined,
  };
}

export function method() {
  const s = data();
  const T = s.meta.totals;
  const g = gold();
  const rel = release();
  return {
    data_version: { version: rel.version, date: rel.date, method_version: rel.method_version, note: rel.note, releases_page: `${SITE_URL}/releases` },
    accuracy_of_the_ai_reading: isScored(g)
      ? {
          status: "scored",
          gold_set_papers: g.n,
          label_agreement_between_the_two_people: g.agreement,
          date: g.date,
          per_category: Object.fromEntries(
            Object.entries(g.categories).map(([k, c]) => [
              ({ U: "used", D: "open_data", C: "credits" } as Record<string, string>)[k] || k,
              { precision_95_range: c ? rangeTxt(c.precision) : null, recall_95_range: c ? rangeTxt(c.recall) : null, right: c?.tp, wrong: c?.fp, missed: c?.fn },
            ]),
          ),
          meaning: "Precision: of the papers we confirm, the share that really are. Recall: of the papers that really are, the share we find. Ranges are 95 percent (Wilson) intervals.",
        }
      : {
          status: "pending",
          note: g.note || "Human gold set being labelled; scores published after it is complete.",
          plan: "500 papers labelled blind by two people; precision and recall per category with 95 percent intervals.",
          consequence: "No accuracy figure is published yet: treat every count as an AI judgement that can be wrong.",
        },
    what_this_is: "A public, independent student project (Albert School x AWS datathon, Group 2), not an official AWS publication. It counts research papers, 2016 to 2026, that actually USED AWS, not just mentioned it. Every count traces to a verbatim sentence, a link and the date the text was read.",
    categories: {
      used: "The authors ran their own work on AWS services.",
      open_data: "They worked with datasets published on AWS open data, without otherwise using AWS.",
      credits: "They thank AWS for credits or support, without otherwise using it.",
      borderline: "Cases where the decision relies on a provisional rule (for example an Amazon grant, or AWS listed among several platforms). Use clear_only to leave them out.",
      not_counted: "Mentions that do not count: technical references, lists of cloud providers, AWS as a company or market, price comparisons, architecture examples, work used by a cited paper, future work, false positives.",
    },
    sources: s.meta.sources,
    pipeline: "Candidates (OpenAlex) -> full text found and read -> AWS named in the body -> read by an AI model -> confirmed. Mentions only in the reference list are dropped.",
    totals: { candidates: T.candidates, full_texts_read: T.text_read, aws_in_body: T.aws_in_body, read_by_ai: T.ai_read, confirmed: T.confirmed, used: T.used, open_data: T.open_data, credits: T.credits, mention_only: T.mention_only },
    funnel_per_year: s.funnel.map((f) => ({
      year: f.y,
      candidates: f.candidates,
      full_texts_read: f.text_read,
      aws_in_body: f.aws_in_body,
      read_by_ai: f.ai_read,
      confirmed: f.confirmed,
      confirmed_per_full_text_read: f.text_read ? Math.round((f.confirmed / f.text_read) * 1000) / 1000 : null,
      partial_year: f.y === s.dataYear || undefined,
    })),
    mention_only_reasons: s.meta.mention_reasons,
    status: {
      state: s.meta.status,
      share_of_candidates_with_full_text_read_percent: Math.round(s.meta.share_read * 1000) / 10,
      data_to: s.meta.data_to,
      built: s.meta.built,
      method_version: s.meta.method_version,
    },
    limits: [
      `Lower bound: ${Math.round(s.meta.share_read * 1000) / 10} percent of candidates had an open full text that was read; the others cannot be classified and are listed, never guessed.`,
      "Only papers with an open full text can be read; closed-access papers are missing, which biases fields and countries.",
      partialNote(s),
      "Compare years with confirmed_per_full_text_read, not raw counts.",
      "Countries and institutions are those of the first author and exist for only part of the papers; shares use papers with that field as denominator.",
      isScored(g)
        ? `The AI model reading each text can err; borderline cases are flagged. Measured on a human gold set of ${g.n} papers (${dateTxt(g.date)}): see accuracy_of_the_ai_reading.`
        : "The AI model reading each text can err; borderline cases are flagged. A human gold-set precision and recall is not published yet (pending).",
      "Open datasets (open_datasets) and other clouds (other_clouds_named_in_same_passages) are read from the same AWS passages: other clouds are not a market share, because only papers that mention AWS were collected.",
    ],
    how_to_cite: `Biaggi, L., Desert, E., Gay-Para, V., Kerrinckx, L.-P., Perotti, S., & Tarifa Stamenova, C. (Albert School Group 2) (${rel.date.slice(0, 4)}). Research Cloud Footprint: research papers that used AWS, 2016-2026 (Version ${rel.version}). Independent student project (Albert School x AWS datathon), ${SITE_URL}, data to ${s.meta.data_to}, method ${s.meta.method_version}. Source code: https://github.com/albert-school-aws-bdd/group-02. Cite the paper page_url and the evidence sentence for any single claim.`,
    full_inventory: `All ${T.candidates.toLocaleString("en-US")} candidates with 31 fields are in the GitHub repository (data/papers.parquet and data/csv/).`,
  };
}

/** Opportunities for AWS (code/opportunities.py): one section, or the list of sections. */
export const OPP_SECTIONS = ["fields", "countries", "institutions", "credits", "research_award", "genai", "adoption", "competitors", "open_data", "prospects"] as const;
export function opportunities(section?: (typeof OPP_SECTIONS)[number]) {
  const o = readOr<Record<string, unknown> | null>("opportunities.json", null);
  if (!o) return { error: "Opportunity analyses not available yet." };
  const head = {
    page_url: `${SITE_URL}/opportunities${section ? `#${section === "research_award" ? "award" : section === "open_data" ? "opendata" : section}` : ""}`,
    generated: o.generated,
    periods: o.periods,
    how_to_read:
      "Counts of confirmed papers. Field and country rates are confirmed AWS papers per 10,000 works published (OpenAlex totals, same document types), fields corrected for the share of open texts read; growth = recent rate / early rate. Credits follow-up matches author names (lower bound). Prospects are papers that mention AWS without using it; compute_limit and hpc signals come from keyword rules, not AI reading. 2026 is partial.",
  };
  if (!section) return { ...head, sections: OPP_SECTIONS, summary: { confirmed: o.confirmed, research_award: o.research_award, credits_followed_by_use: (o.credits as { followed_by_use: unknown }).followed_by_use } };
  return { ...head, section, data: o[section] };
}
