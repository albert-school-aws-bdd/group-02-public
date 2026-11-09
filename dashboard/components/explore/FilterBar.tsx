"use client";

import { useState } from "react";
import { catName, fmt, isDefault, type Cat, type Filters } from "@/lib/explore";

export type Opts = { fields: string[]; countries: string[]; services: string[] };

const CATS: Cat[] = ["", "U", "D", "C", "D!", "C!"];

export default function FilterBar({
  f,
  setF,
  opts,
  count,
  total,
  y0,
  y1,
}: {
  f: Filters;
  setF: (fn: (f: Filters) => Filters) => void;
  opts: Opts;
  count: number;
  total: number;
  y0: number;
  y1: number;
}) {
  const [open, setOpen] = useState(false);
  const yrs: number[] = [];
  for (let y = y0; y <= y1; y++) yrs.push(y);
  const set = (p: Partial<Filters>) => setF((c) => ({ ...c, ...p }));
  const dirty = !isDefault(f, y0, y1);
  const active = [f.y0 !== y0 || f.y1 !== y1, !!f.fld, !!f.cty, !!f.svc, !!f.cat, f.strict, ...Object.values(f.x).map(Boolean)].filter(Boolean).length;
  return (
    <div className="fbar" role="region" aria-label="Filters">
      <div className="fbar-in col">
        <div className="fbar-top">
          <p className="fcount" aria-live="polite">
            <b>{fmt(count)}</b> of {fmt(total)} papers
          </p>
          <button type="button" className="fbar-toggle" aria-expanded={open} aria-controls="fbar-grid" onClick={() => setOpen((o) => !o)}>
            Filters{active ? ` (${active})` : ""}
          </button>
        </div>
        <div id="fbar-grid" className={`fgrid${open ? " is-open" : ""}`}>
          <span className="fyears">
            <select aria-label="From year" value={f.y0} onChange={(e) => set({ y0: +e.target.value, y1: Math.max(+e.target.value, f.y1) })}>
              {yrs.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <span aria-hidden="true">to</span>
            <select aria-label="To year" value={f.y1} onChange={(e) => set({ y1: +e.target.value, y0: Math.min(+e.target.value, f.y0) })}>
              {yrs.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </span>
          <select aria-label="Field" value={f.fld} onChange={(e) => set({ fld: e.target.value })}>
            <option value="">All fields</option>
            {opts.fields.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <select aria-label="Country of the first author" value={f.cty} onChange={(e) => set({ cty: e.target.value })}>
            <option value="">All countries</option>
            {opts.countries.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <select aria-label="Service" value={f.svc} onChange={(e) => set({ svc: e.target.value })}>
            <option value="">All services</option>
            {opts.services.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <select aria-label="Category" value={f.cat} onChange={(e) => set({ cat: e.target.value as Cat })}>
            {CATS.map((c) => (
              <option key={c} value={c}>
                {catName(c)}
              </option>
            ))}
          </select>
          <span className="seg" role="group" aria-label="Count">
            <button type="button" aria-pressed={!f.strict} onClick={() => set({ strict: false })} title="Every confirmed paper, edge cases included">
              Broad
            </button>
            <button type="button" aria-pressed={f.strict} onClick={() => set({ strict: true })} title="Only papers without any edge case">
              Strict
            </button>
          </span>
          <button type="button" className="freset" disabled={!dirty} onClick={() => setF(() => ({ y0, y1, fld: "", cty: "", svc: "", cat: "", strict: false, x: {} }))}>
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
