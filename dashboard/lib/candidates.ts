"use client";

// The index of all candidates (public/data/candidates.json), loaded only by the Check a paper page.

export type CandRow = { id: string; doi: string; y: number; code: string };
export type CandIndex = { legend: Record<string, string>; total: number; byId: Map<string, CandRow>; byDoi: Map<string, CandRow> };

let cache: Promise<CandIndex> | null = null;

export function loadCandidates(): Promise<CandIndex> {
  if (!cache) {
    cache = fetch("/data/candidates.json")
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<{ legend: Record<string, string>; rows: [string, string, number, string][] }>;
      })
      .then((d) => {
        const byId = new Map<string, CandRow>();
        const byDoi = new Map<string, CandRow>();
        for (const [id, doi, y, code] of d.rows) {
          const row = { id, doi, y, code };
          byId.set(id, row);
          if (doi) byDoi.set(doi, row);
        }
        return { legend: d.legend, total: d.rows.length, byId, byDoi };
      })
      .catch((e) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}

export type Ref = { kind: "doi"; value: string } | { kind: "openalex"; value: string } | null;

/** A DOI, an OpenAlex id (W123…), or a doi.org / openalex.org link, in whatever way it was pasted. */
export function parseRef(input: string): Ref {
  let s = input.trim();
  if (!s) return null;
  const oa = /(?:^|openalex\.org\/(?:works\/)?|api\.openalex\.org\/works\/)(W\d{4,})\b/i.exec(s);
  if (oa && !/10\.\d{4,9}\//.test(s)) return { kind: "openalex", value: oa[1].replace(/^w/, "").toUpperCase().replace(/^W/, "") };
  try {
    if (/%[0-9a-f]{2}/i.test(s)) s = decodeURIComponent(s);
  } catch {
    /* keep s */
  }
  const d = /10\.\d{4,9}\/[^\s"<>?#]+/.exec(s);
  if (d) return { kind: "doi", value: d[0].replace(/[).,;:\]}]+$/, "").toLowerCase() };
  return null;
}
