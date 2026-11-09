"use client";

import BorderBeam from "./BorderBeam";
import type { SavedPaper } from "@/lib/data";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";

type Paper = SavedPaper & { h: string };

let cache: Promise<Paper[]> | null = null;
const load = () =>
  (cache ??= fetch("/data/papers.json")
    .then((r) => r.json() as Promise<Record<string, unknown>[]>)
    .then((a) =>
      a.map((p) => ({
        id: String(p.id),
        t: String(p.t ?? ""),
        y: Number(p.y),
        link: String(p.link ?? ""),
        h: [p.t, p.s, ...((p.svc as string[]) || []), p.fld, ...((p.cty as string[]) || []), p.y, p.fa, p.venue]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
      })),
    ));

export type SearchHandle = { focus: () => void; fill: (q: string) => void };

const Search = forwardRef<
  SearchHandle,
  { total: number; beamActive: boolean; animate: boolean; saved: Set<string>; onToggleSave: (p: SavedPaper) => void }
>(function Search({ total, beamActive, animate, saved, onToggleSave }, ref) {
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [papers, setPapers] = useState<Paper[]>([]);
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [mac, setMac] = useState(false);

  useImperativeHandle(ref, () => ({
    focus: () => input.current?.focus({ preventScroll: true }),
    fill: (v: string) => {
      load().then(setPapers).catch(() => undefined);
      setQ(v);
      setIdx(0);
      setOpen(true);
      input.current?.focus({ preventScroll: true });
    },
  }));
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)), []);

  const ensure = () => {
    if (papers.length) return;
    load().then(setPapers).catch(() => undefined);
  };

  const results = useMemo(() => {
    const toks = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!toks.length) return [];
    const title: Paper[] = [];
    const other: Paper[] = [];
    for (const p of papers) {
      if (!toks.every((k) => p.h.includes(k))) continue;
      const inTitle = toks.every((k) => p.t.toLowerCase().includes(k));
      (inTitle ? title : other).push(p);
      if (title.length >= 8) break;
    }
    return [...title, ...other].slice(0, 8);
  }, [q, papers]);

  const show = open && q.trim().length > 0;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIdx((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      const p = results[idx];
      if (p?.link) window.open(p.link, "_blank", "noopener,noreferrer");
    } else if (e.key === "Escape") {
      if (q) setQ("");
      else input.current?.blur();
    }
  };

  return (
    <div className="search-wrap">
      <div className="search">
        <BorderBeam active={beamActive} animate={animate} />
        <svg className="search-ico" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <circle cx="7.5" cy="7.5" r="5.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
          <path d="M11.5 11.5L16 16" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <input
          ref={input}
          type="search"
          className="search-input"
          role="combobox"
          aria-expanded={show}
          aria-controls="search-list"
          aria-autocomplete="list"
          aria-label="Search papers"
          placeholder={`Search ${total.toLocaleString("en-US")} confirmed papers`}
          autoComplete="off"
          spellCheck={false}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setIdx(0);
            setOpen(true);
          }}
          onFocus={() => {
            ensure();
            setOpen(true);
          }}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKeyDown}
        />
        {!q && (
          <kbd className="kbd" aria-hidden="true">
            {mac ? "⌘K" : "Ctrl K"}
          </kbd>
        )}
      </div>
      {show && (
        <ul id="search-list" className="results" role="listbox" aria-label="Matching papers">
          {results.length === 0 && <li className="result-empty">{papers.length ? "No paper matches." : "Loading papers"}</li>}
          {results.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === idx} className="result-row">
              <a
                className={`result${i === idx ? " is-on" : ""}`}
                href={p.link}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={-1}
                onMouseEnter={() => setIdx(i)}
                onMouseDown={(e) => e.preventDefault()}
              >
                <span className="result-t">{p.t}</span>
                <span className="result-y">{p.y}</span>
              </a>
              <button
                type="button"
                className="save-btn"
                aria-pressed={saved.has(p.id)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onToggleSave({ id: p.id, t: p.t, y: p.y, link: p.link })}
              >
                {saved.has(p.id) ? "Saved" : "Save"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

export default Search;
