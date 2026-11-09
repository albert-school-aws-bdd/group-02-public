"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { catName, fmt, X_LABEL, type Filters } from "@/lib/explore";
import { toggleSaved, useSaved } from "@/lib/saved";
import { CatTags } from "./PaperPanel";
import { Empty, Evidence, Section, type Ctx } from "./ui";

const PAGE = 20;
type Sort = "new" | "old" | "az";

export default function Explorer({ ctx, setF }: { ctx: Ctx; setF: (fn: (f: Filters) => Filters) => void }) {
  const { fp, f, open, y0, y1 } = ctx;
  const saved = useSaved();
  const savedIds = useMemo(() => new Set(saved.map((p) => p.id)), [saved]);
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<Sort>("new");
  const [q, setQ] = useState(f.x.q || "");
  const topRef = useRef<HTMLDivElement>(null);

  // keep the box in step when the hash or a chip changes the search text
  useEffect(() => setQ(f.x.q || ""), [f.x.q]);
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (q.trim() !== (f.x.q || "")) setF((c) => ({ ...c, x: { ...c.x, q: q.trim() } }));
    }, 220);
    return () => window.clearTimeout(t);
  }, [q, f.x.q, setF]);
  useEffect(() => setPage(0), [fp, sort]);

  const sorted = useMemo(() => {
    const a = [...fp];
    if (sort === "new") a.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
    else if (sort === "old") a.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
    else a.sort((x, y) => x.t.localeCompare(y.t));
    return a;
  }, [fp, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE));
  const cur = Math.min(page, pages - 1);
  const slice = sorted.slice(cur * PAGE, cur * PAGE + PAGE);
  const go = (n: number) => {
    setPage(n);
    topRef.current?.scrollIntoView({ block: "start" });
  };

  const chips: { k: string; label: string; clear: (c: Filters) => Filters }[] = [];
  if (f.y0 !== y0 || f.y1 !== y1) chips.push({ k: "y", label: f.y0 === f.y1 ? String(f.y0) : `${f.y0} to ${f.y1}`, clear: (c) => ({ ...c, y0, y1 }) });
  if (f.fld) chips.push({ k: "fld", label: f.fld, clear: (c) => ({ ...c, fld: "" }) });
  if (f.cty) chips.push({ k: "cty", label: f.cty, clear: (c) => ({ ...c, cty: "" }) });
  if (f.svc) chips.push({ k: "svc", label: f.svc, clear: (c) => ({ ...c, svc: "" }) });
  if (f.cat) chips.push({ k: "cat", label: catName(f.cat), clear: (c) => ({ ...c, cat: "" }) });
  if (f.strict) chips.push({ k: "strict", label: "Strict count", clear: (c) => ({ ...c, strict: false }) });
  for (const [k, v] of Object.entries(f.x)) if (v && k !== "q") chips.push({ k: `x${k}`, label: `${X_LABEL[k]}: ${v}`, clear: (c) => ({ ...c, x: { ...c.x, [k]: "" } }) });

  return (
    <Section id="explorer" title="Paper explorer" takeaway={`${fmt(fp.length)} papers match the filters. Open one to read the sentence that proves it.`}>
      <div ref={topRef} className="ex-tools">
        <div className="ex-search">
          <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="7.5" cy="7.5" r="5.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <path d="M11.5 11.5L16 16" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, evidence, author, venue, service" aria-label="Search the papers" />
        </div>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="new">Newest first</option>
          <option value="old">Oldest first</option>
          <option value="az">Title, A to Z</option>
        </select>
      </div>
      {chips.length ? (
        <ul className="chipsx" aria-label="Active filters">
          {chips.map((c) => (
            <li key={c.k}>
              <button type="button" onClick={() => setF(c.clear)} aria-label={`Remove filter ${c.label}`}>
                {c.label}
                <svg width="9" height="9" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="2" fill="none" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {!slice.length ? (
        <Empty>No paper matches. Remove a filter or change the search text.</Empty>
      ) : (
        <ol className="plist" start={cur * PAGE + 1}>
          {slice.map((p) => (
            <li key={p.id} className="pr">
              <span className="pr-y">{p.y}</span>
              <div className="pr-main">
                <button type="button" className="pr-t" onClick={() => open(p.id)}>
                  {p.t}
                </button>
                <p className="pr-m">
                  <CatTags p={p} />
                  <span>{[p.venue, p.svcS.slice(0, 3).join(", ")].filter(Boolean).join(" · ")}</span>
                </p>
                <p className="pr-e">
                  <Evidence p={p} />
                </p>
              </div>
              <button
                type="button"
                className="save-btn pr-s"
                aria-pressed={savedIds.has(p.id)}
                onClick={() => toggleSaved({ id: p.id, t: p.t, y: p.y, link: p.link })}
                aria-label={`${savedIds.has(p.id) ? "Remove from saved" : "Save"}: ${p.t}`}
              >
                {savedIds.has(p.id) ? "Saved" : "Save"}
              </button>
            </li>
          ))}
        </ol>
      )}
      {sorted.length > PAGE ? (
        <nav className="pager" aria-label="Pages">
          <button type="button" className="btn-s" disabled={cur === 0} onClick={() => go(cur - 1)}>
            Previous
          </button>
          <span className="pager-n">
            {fmt(cur * PAGE + 1)} to {fmt(Math.min(sorted.length, cur * PAGE + PAGE))} of {fmt(sorted.length)}
          </span>
          <button type="button" className="btn-s" disabled={cur >= pages - 1} onClick={() => go(cur + 1)}>
            Next
          </button>
        </nav>
      ) : null}
    </Section>
  );
}
