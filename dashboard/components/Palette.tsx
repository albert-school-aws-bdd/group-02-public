"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { loadPapers } from "@/lib/papers-cache";
import { countBy, type Paper } from "@/lib/explore";
import { useNl } from "@/lib/nlview";
import NlChips from "./NlChips";

type Row = { key: string; kind: "paper" | "filter" | "nl"; label: string; sub: string; href: string };

/** Command palette for the inner screens: papers by words, plus services, fields and countries as filters. */
export default function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const last = useRef<HTMLElement | null>(null);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    last.current = document.activeElement as HTMLElement | null;
    setQ("");
    setIdx(0);
    loadPapers().then(setPapers).catch(() => undefined);
    const t = window.setTimeout(() => input.current?.focus(), 30);
    return () => {
      window.clearTimeout(t);
      last.current?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const vocab = useMemo(() => {
    const names = new Map(papers.flatMap((p) => p.od.map((d) => [d.slug, d.name] as const)));
    return [
      ...countBy(papers, (p) => p.svcS).slice(0, 80).map((c) => ({ ...c, val: c.key, type: "Service", p: "s" })),
      ...countBy(papers, (p) => p.fld).map((c) => ({ ...c, val: c.key, type: "Field", p: "fl" })),
      ...countBy(papers, (p) => p.cty).map((c) => ({ ...c, val: c.key, type: "Country", p: "c" })),
      ...countBy(papers, (p) => p.od.map((d) => d.slug)).map((c) => ({ key: names.get(c.key) || c.key, n: c.n, val: c.key, type: "Open dataset", p: "od" })),
    ];
  }, [papers]);

  const nl = useNl(q, papers);

  const rows = useMemo<Row[]>(() => {
    const toks = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!toks.length) return [];
    const f: Row[] = vocab
      .filter((v) => v.key.toLowerCase().includes(q.trim().toLowerCase()))
      .slice(0, 4)
      .map((v) => ({ key: `f-${v.p}-${v.val}`, kind: "filter", label: v.key, sub: `${v.type} · ${v.n} ${v.n === 1 ? "paper" : "papers"}`, href: `/papers?${v.p}=${encodeURIComponent(v.val)}` }));
    const title: Paper[] = [];
    const other: Paper[] = [];
    for (const p of papers) {
      if (!toks.every((k) => p.h.includes(k))) continue;
      (toks.every((k) => p.t.toLowerCase().includes(k)) ? title : other).push(p);
      if (title.length >= 8) break;
    }
    const pr: Row[] = [...title, ...other].slice(0, 6).map((p) => ({ key: p.id, kind: "paper", label: p.t, sub: String(p.y), href: `/papers/${encodeURIComponent(p.id)}` }));
    const lead: Row[] = nl
      ? [{ key: "nl", kind: "nl", label: nl.parsed.chips.map((c) => c.label).join(" · "), sub: `${nl.count.toLocaleString("en-US")} ${nl.count === 1 ? "paper" : "papers"}`, href: nl.href }]
      : [];
    return [...lead, ...f, ...pr];
  }, [q, papers, vocab, nl]);

  const go = (r: Row | undefined) => {
    if (!r) return;
    onClose();
    router.push(r.href);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIdx((i) => Math.min(i + 1, Math.max(rows.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(rows[idx]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "Tab") {
      e.preventDefault(); // one focus target: the input
    }
  };

  if (!open) return null;
  return (
    <div className="pal" role="dialog" aria-modal="true" aria-label="Search papers">
      <div className="pal-scrim" onClick={onClose} aria-hidden="true" />
      <div className="pal-box">
        <div className="search pal-field">
          <svg className="search-ico" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="7.5" cy="7.5" r="5.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <path d="M11.5 11.5L16 16" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <input
            ref={input}
            className="search-input"
            role="combobox"
            aria-expanded={rows.length > 0}
            aria-controls="pal-list"
            aria-autocomplete="list"
            aria-activedescendant={rows[idx] ? `pal-${idx}` : undefined}
            aria-label="Search papers, services, fields, countries and open datasets"
            placeholder="Search papers, services, fields, countries, datasets"
            autoComplete="off"
            spellCheck={false}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={onKey}
          />
          <kbd className="kbd" aria-hidden="true">Esc</kbd>
        </div>
        {nl ? <NlChips chips={nl.parsed.chips} /> : null}
        {q.trim() && (
          <ul id="pal-list" className="pal-list" role="listbox" aria-label="Results">
            {rows.length === 0 && <li className="result-empty">{papers.length ? "Nothing matches. Try a service, a field, a country or a dataset." : "Loading papers"}</li>}
            {rows.map((r, i) => (
              <li key={r.key} id={`pal-${i}`} role="option" aria-selected={i === idx}>
                <button type="button" tabIndex={-1} className={`pal-row${i === idx ? " is-on" : ""}`} onMouseEnter={() => setIdx(i)} onClick={() => go(r)}>
                  <span className="pal-kind">{r.kind === "nl" ? "Go" : r.kind === "filter" ? "Filter" : "Paper"}</span>
                  <span className="result-t">{r.label}</span>
                  <span className="result-y">{r.sub}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
