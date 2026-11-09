"use client";

import { useMemo } from "react";
import { matches, toParams, type Paper } from "./explore";
import { buildVocab, parseQuery, type Parsed, type Vocab } from "./nlquery";

/** The query read as filters (needs the papers for the vocabulary), with the link and the count it leads to. */
export function useNl(q: string, papers: Paper[]) {
  const vocab = useMemo<Vocab | null>(() => (papers.length ? buildVocab(papers) : null), [papers]);
  return useMemo(() => {
    if (!vocab || !q.trim()) return null;
    const parsed: Parsed = parseQuery(q, vocab);
    if (!parsed.n) return null;
    const qs = toParams(parsed.filters, vocab.y0, vocab.y1).toString();
    return { parsed, href: `/papers${qs ? `?${qs}` : ""}`, count: papers.filter((p) => matches(p, parsed.filters)).length };
  }, [q, vocab, papers]);
}
