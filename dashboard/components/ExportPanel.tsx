"use client";

import { useEffect, useMemo, useState } from "react";
import { derive, fmt, matches, type Filters, type Paper } from "@/lib/explore";
import { COLS, build, columnsFor, filtersFromLocation, type Dataset, type Format, type Raw } from "@/lib/export";

type Row = { r: Raw; p: Paper };
let cache: Promise<Row[]> | null = null;
const load = () =>
  (cache ??= fetch("/data/papers.json")
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<Raw[]>;
    })
    .then((a) => a.map((r) => ({ r, p: derive(r) })))
    .catch((e) => {
      cache = null;
      throw e;
    }));

const FILES: Record<Dataset, string> = { confirmed: "cloud-footprint-confirmed-papers", evidence: "cloud-footprint-evidence-sentences", filtered: "cloud-footprint-filtered-view" };

export default function ExportPanel({ open }: { open: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [ds, setDs] = useState<Dataset>("confirmed");
  const [fmtSel, setFmt] = useState<Format>("csv");
  const [all, setAll] = useState(false);
  const [chosen, setChosen] = useState<string[]>(() => COLS.filter((c) => c.def).map((c) => c.key));
  const [view, setView] = useState<{ f: Filters; active: boolean } | null>(null);
  const [done, setDone] = useState("");

  useEffect(() => {
    if (!open) return;
    setDone("");
    load().then(setRows).catch(() => setFailed(true));
  }, [open]);

  // The filtered view is whatever the address of the page says when the panel opens.
  useEffect(() => {
    if (!open || !rows) return;
    const ys = rows.map((x) => x.p.y);
    const v = filtersFromLocation(Math.min(...ys), Math.max(...ys));
    setView(v);
    setDs((d) => (d === "filtered" && !v.active ? "confirmed" : d));
  }, [open, rows]);

  const picked = useMemo(() => {
    if (!rows) return [];
    return ds === "filtered" && view ? rows.filter((x) => matches(x.p, view.f)) : rows;
  }, [rows, ds, view]);

  const cols = columnsFor(ds, chosen, all);
  const canDownload = !!rows && picked.length > 0 && cols.length > 0;

  const download = () => {
    const blob = build(fmtSel, cols, picked);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const name = `${FILES[ds]}.${fmtSel}`;
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    setDone(`Downloaded ${name} (${fmt(picked.length)} rows).`);
  };

  const toggle = (k: string) => setChosen((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]));
  const datasets: { id: Dataset; label: string; hint: string; off?: boolean }[] = [
    { id: "confirmed", label: "Confirmed papers", hint: "Every paper that used AWS, used its open data or got its credits." },
    { id: "evidence", label: "Evidence sentences only", hint: "One row per paper: the sentence, where it was found, links, date read." },
    {
      id: "filtered",
      label: "Current filtered view",
      hint: view?.active ? "The filters in the address of this page." : "No filter is active on this page. Set filters on a section, then export.",
      off: !view?.active,
    },
  ];

  return (
    <div className="exp">
      <fieldset className="exp-set">
        <legend>Dataset</legend>
        {datasets.map((d) => (
          <label key={d.id} className={`opt${d.off ? " is-off" : ""}`}>
            <input type="radio" name="exp-ds" checked={ds === d.id} disabled={d.off} onChange={() => setDs(d.id)} />
            <span>
              <b>{d.label}</b>
              <small>{d.hint}</small>
            </span>
          </label>
        ))}
      </fieldset>

      <fieldset className="exp-set">
        <legend>Format</legend>
        <div className="seg" role="group" aria-label="File format">
          <button type="button" aria-pressed={fmtSel === "csv"} onClick={() => setFmt("csv")}>CSV (UTF-8 with BOM)</button>
          <button type="button" aria-pressed={fmtSel === "json"} onClick={() => setFmt("json")}>JSON</button>
        </div>
      </fieldset>

      <fieldset className="exp-set" disabled={ds === "evidence"}>
        <legend>Columns</legend>
        {ds === "evidence" ? (
          <p className="exp-note">Fixed for this dataset: id, year, title, evidence sentence and section, links, date read, confidence.</p>
        ) : (
          <>
            <label className="opt opt-s">
              <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
              <span><b>All fields</b><small>{COLS.length} columns, including authors, funders and details.</small></span>
            </label>
            {!all && (
              <ul className="cols">
                {COLS.map((c) => (
                  <li key={c.key}>
                    <label>
                      <input type="checkbox" checked={chosen.includes(c.key)} onChange={() => toggle(c.key)} />
                      <span>{c.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </fieldset>

      <div className="exp-foot">
        <p className="exp-count" aria-live="polite">
          {failed ? "The data could not be loaded. Reload the page." : rows ? <><b>{fmt(picked.length)}</b> {picked.length === 1 ? "paper" : "papers"} · {cols.length} columns</> : "Loading the data"}
        </p>
        <button type="button" className="btn btn-fill exp-dl" disabled={!canDownload} onClick={download}>
          Download {fmtSel.toUpperCase()}
        </button>
        <p className="exp-done" role="status">{done}</p>
        <p className="exp-note">
          The full inventory (all 130,209 candidates, 31 fields) lives in the GitHub repository, in <code>data/papers.parquet</code> and <code>data/csv/</code>.
        </p>
      </div>
    </div>
  );
}
