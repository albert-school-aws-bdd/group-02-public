import { catName, edgeName, emptyFilters, fromParams, matches, type Filters, type Paper } from "./explore";
import { SITE_URL } from "./site";

export type Raw = Record<string, unknown>;
export type Col = { key: string; label: string; def?: boolean; get: (r: Raw, p: Paper) => unknown };

const str = (v: unknown) => (v == null || v === "NaN" || v === "nan" ? "" : String(v));
const raw = (k: string) => (r: Raw) => (r[k] == null ? "" : r[k]);

export const COLS: Col[] = [
  { key: "id", label: "OpenAlex id", def: true, get: raw("id") },
  { key: "year", label: "Year", def: true, get: raw("y") },
  { key: "title", label: "Title", def: true, get: raw("t") },
  { key: "categories", label: "Categories", def: true, get: (_, p) => p.cat.map((c) => catName(c as "U" | "D" | "C")) },
  { key: "services", label: "AWS services", def: true, get: (_, p) => p.svcS },
  { key: "field", label: "Field", def: true, get: (_, p) => p.fld },
  { key: "first_author_country", label: "First-author country", def: true, get: (_, p) => p.cty },
  { key: "evidence_sentence", label: "Evidence sentence", def: true, get: raw("s") },
  { key: "paper_link", label: "Paper link", def: true, get: raw("link") },
  { key: "text_read_link", label: "Link to the text read", def: true, get: raw("pdf") },
  { key: "date_read", label: "Date read", def: true, get: raw("read") },
  { key: "confidence", label: "Confidence", def: true, get: raw("conf") },
  { key: "page_url", label: "Page on this site", def: true, get: (r) => `${SITE_URL}/papers/${encodeURIComponent(str(r.id))}` },
  { key: "date_published", label: "Publication date", get: raw("date") },
  { key: "venue", label: "Venue", get: raw("venue") },
  { key: "venue_type", label: "Venue type", get: raw("vtype") },
  { key: "published_type", label: "Document type", get: raw("type") },
  { key: "open_access", label: "Open access status", get: raw("oa") },
  { key: "preprint", label: "Preprint", get: raw("pre") },
  { key: "evidence_section", label: "Evidence section", get: raw("sec") },
  { key: "borderline_reason", label: "Borderline reason", get: (_, p) => (p.edge ? edgeName(p.edge) : "") },
  { key: "type_of_use", label: "Type of use", get: raw("use") },
  { key: "how_described", label: "How AWS is described", get: raw("how") },
  { key: "details", label: "Details", get: raw("det") },
  { key: "domain", label: "Domain", get: raw("dom") },
  { key: "subfield", label: "Subfield", get: raw("sub") },
  { key: "first_author", label: "First author", get: raw("fa") },
  { key: "first_author_affiliation", label: "First-author affiliation", get: raw("faAff") },
  { key: "last_author", label: "Last author", get: raw("la") },
  { key: "last_author_affiliation", label: "Last-author affiliation", get: raw("laAff") },
  { key: "author_countries", label: "All author countries", get: (_, p) => p.ctyL },
  { key: "institution_type", label: "Institution type", get: (_, p) => p.instT },
  { key: "funders", label: "Funders", get: (_, p) => p.fundL },
  { key: "ai_model", label: "AI model", get: (_, p) => p.model },
  { key: "open_datasets", label: "AWS open datasets named", get: (_, p) => p.od.map((d) => d.name) },
  { key: "open_dataset_pages", label: "Open dataset registry pages", get: (_, p) => p.od.map((d) => `https://registry.opendata.aws/${d.slug}/`) },
  { key: "other_clouds_named", label: "Other clouds named in the same passages", get: (_, p) => p.oc },
];

export const EVIDENCE_KEYS = ["id", "year", "title", "evidence_sentence", "evidence_section", "paper_link", "text_read_link", "date_read", "confidence"];

export type Dataset = "confirmed" | "evidence" | "filtered";
export type Format = "csv" | "json";

export function columnsFor(ds: Dataset, chosen: string[], all: boolean): Col[] {
  if (ds === "evidence") return EVIDENCE_KEYS.map((k) => COLS.find((c) => c.key === k)).filter((c): c is Col => !!c);
  if (all) return COLS;
  return COLS.filter((c) => chosen.includes(c.key));
}

function csvCell(v: unknown): string {
  let s = Array.isArray(v) ? v.join("; ") : v == null ? "" : String(v);
  if (typeof v === "string" && /^[=+@\t\r]|^-(?!\d)/.test(s)) s = "'" + s; // keep spreadsheets from running text as formulas
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function build(format: Format, cols: Col[], rows: { r: Raw; p: Paper }[]): Blob {
  if (format === "json") {
    const out = rows.map(({ r, p }) => Object.fromEntries(cols.map((c) => [c.key, c.get(r, p)])));
    return new Blob([JSON.stringify(out, null, 1)], { type: "application/json;charset=utf-8" });
  }
  const lines = [cols.map((c) => csvCell(c.key)).join(",")];
  for (const { r, p } of rows) lines.push(cols.map((c) => csvCell(c.get(r, p))).join(","));
  return new Blob(["﻿", lines.join("\r\n"), "\r\n"], { type: "text/csv;charset=utf-8" });
}

export function filtersFromLocation(y0: number, y1: number): { f: Filters; active: boolean } {
  const f = fromParams(new URLSearchParams(window.location.search), y0, y1);
  const d = emptyFilters(y0, y1);
  const active = JSON.stringify(f) !== JSON.stringify(d);
  return { f, active };
}

