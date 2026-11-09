"use client";

import { useEffect, useRef, useState } from "react";
import { fmt } from "@/lib/explore";
import { termRegex } from "@/lib/explore";
import type { Filters, Paper } from "@/lib/explore";

export type Pick = (patch: Partial<Omit<Filters, "x">> & { x?: Record<string, string> }) => void;
export type Ctx = { fp: Paper[]; all: Paper[]; f: Filters; pick: Pick; open: (id: string) => void; y0: number; y1: number; builtYear: number };

export function Section({
  id,
  title,
  takeaway,
  children,
}: {
  id: string;
  title: string;
  takeaway: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setOn(true);
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section ref={ref} id={id} className={`sec${on ? " is-in" : ""}`} aria-labelledby={`${id}-t`}>
      <div className="col">
        <header className="sec-head">
          <h2 id={`${id}-t`} className="sec-t">
            {title}
          </h2>
          <p className="sec-take">{takeaway}</p>
        </header>
        {children}
      </div>
    </section>
  );
}

export function Empty({ children = "No papers match these filters." }: { children?: React.ReactNode }) {
  return <p className="empty">{children}</p>;
}

export type BarRow = { key: string; label: string; n: number; sub?: string };

export function HBars({
  rows,
  total,
  onPick,
  noun = "papers",
  label,
}: {
  rows: BarRow[];
  total: number;
  onPick?: (key: string) => void;
  noun?: string;
  label?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="hb" aria-label={label}>
      {rows.map((r, i) => {
        const share = total ? Math.round((r.n / total) * 100) : 0;
        const shareTxt = r.n > 0 && share < 1 ? "<1%" : `${share}%`;
        const inner = (
          <>
            <span className="hb-l" title={r.label}>
              {r.label}
            </span>
            <span className="hb-track">
              <span className="hb-fill draw-x" style={{ width: `${(r.n / max) * 100}%`, ["--d" as string]: `${i * 45}ms` }} />
            </span>
            <span className="hb-n">
              {fmt(r.n)}
              <i>{shareTxt}</i>
            </span>
          </>
        );
        return (
          <li key={r.key}>
            {onPick ? (
              <button
                type="button"
                className="hb-row"
                onClick={() => onPick(r.key)}
                data-tip={`${r.label}: ${fmt(r.n)} ${noun}${r.sub ? ` · ${r.sub}` : ""}. Click to list them.`}
                aria-label={`${r.label}: ${fmt(r.n)} ${noun}. Show them in the explorer`}
              >
                {inner}
              </button>
            ) : (
              <div className="hb-row" data-tip={`${r.label}: ${fmt(r.n)} ${noun}`}>
                {inner}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export type HeatCell = { v: number; text: string; tip: string };

export function Heat({
  rows,
  cols,
  cell,
  onCell,
  onRow,
  colLabel = (c) => String(c),
  rowHead,
}: {
  rows: { key: string; label: string }[];
  cols: (string | number)[];
  cell: (r: string, c: string | number) => HeatCell;
  onCell: (r: string, c: string | number) => void;
  onRow?: (r: string) => void;
  colLabel?: (c: string | number) => string;
  rowHead?: string;
}) {
  return (
    <div className="heat" role="table" aria-label={rowHead}>
      <div className="hrow hhead" role="row" aria-hidden="true">
        <span className="hlab">{rowHead}</span>
        <span className="hcells" style={{ ["--n" as string]: cols.length }}>
          {cols.map((c) => (
            <span key={c} className="hcol">
              {typeof c === "number" ? (
                <>
                  <span className="y4">{c}</span>
                  <span className="y2">&rsquo;{String(c).slice(-2)}</span>
                </>
              ) : (
                colLabel(c)
              )}
            </span>
          ))}
        </span>
      </div>
      {rows.map((r, ri) => (
        <div className="hrow" role="row" key={r.key}>
          {onRow ? (
            <button type="button" className="hlab hlab-b" onClick={() => onRow(r.key)} title={r.label}>
              {r.label}
            </button>
          ) : (
            <span className="hlab" title={r.label}>
              {r.label}
            </span>
          )}
          <span className="hcells" style={{ ["--n" as string]: cols.length }}>
            {cols.map((c, ci) => {
              const d = cell(r.key, c);
              const L = d.v <= 0 ? 0 : Math.round(46 + Math.sqrt(Math.min(1, d.v)) * 209);
              return (
                <button
                  type="button"
                  key={c}
                  className={`hcell draw-f${d.v <= 0 ? " is-zero" : ""}`}
                  style={{
                    background: d.v <= 0 ? undefined : `rgb(${L},${L},${L})`,
                    color: L > 140 ? "#000" : "#fff",
                    ["--d" as string]: `${(ri * 3 + ci) * 14}ms`,
                  }}
                  data-tip={d.tip}
                  aria-label={d.tip}
                  onClick={() => onCell(r.key, c)}
                >
                  {d.text}
                </button>
              );
            })}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { cls: string; label: string }[] }) {
  return (
    <ul className="legend">
      {items.map((i) => (
        <li key={i.cls}>
          <span className={`sw ${i.cls}`} aria-hidden="true" />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function Block({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="blk">
      <h3 className="blk-t">{title}</h3>
      {note ? <p className="blk-note">{note}</p> : null}
      {children}
    </div>
  );
}

/** Evidence sentence with the AWS terms set in white and the rest in grey. */
export function Evidence({ p, className = "" }: { p: Paper; className?: string }) {
  const parts = p.s.split(termRegex(p));
  return (
    <span className={`ev-s ${className}`}>
      {parts.map((x, i) => (i % 2 ? <mark key={i}>{x}</mark> : <span key={i}>{x}</span>))}
    </span>
  );
}
