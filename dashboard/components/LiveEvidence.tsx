"use client";

import { useEffect, useMemo, useState } from "react";
import type { LivePaper, SavedPaper } from "@/lib/data";
import { useT } from "@/lib/i18n/react";

const TERM = /(Amazon Web Services|AWS|Amazon [A-Z][\w-]+|EC2|S3|SageMaker|Lambda|Bedrock)/;

export default function LiveEvidence({
  papers,
  active,
  reduced,
  saved,
  onToggleSave,
}: {
  papers: LivePaper[];
  active: boolean;
  reduced: boolean;
  saved: Set<string>;
  onToggleSave: (p: SavedPaper) => void;
}) {
  const t = useT();
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const cur = papers[i % papers.length];
  const len = cur.s.length;
  const parts = useMemo(() => cur.s.split(TERM), [cur]);

  useEffect(() => {
    if (reduced) {
      setN(len);
      return;
    }
    setN(0);
    if (!active) return;
    let k = 0;
    const iv = window.setInterval(() => {
      k += 1;
      setN(k);
      if (k >= len) window.clearInterval(iv);
    }, Math.min(28, 3000 / len));
    const to = window.setTimeout(() => setI((x) => (x + 1) % papers.length), 6000);
    return () => {
      window.clearInterval(iv);
      window.clearTimeout(to);
    };
  }, [i, active, reduced, len, papers.length]);

  let left = n;
  const typed = parts.map((x, idx) => {
    const take = Math.max(0, Math.min(left, x.length));
    left -= take;
    if (!take) return null;
    const t = x.slice(0, take);
    return idx % 2 === 1 ? (
      <span key={idx} className="ev-hit">{t}</span>
    ) : (
      <span key={idx}>{t}</span>
    );
  });
  const done = n >= len;

  return (
    <section className="live" aria-label={t("Live evidence, one confirmed paper at a time")}>
      <div className="ev-box" aria-live="off">
        <p className="ev-ghost" aria-hidden="true">{cur.s}</p>
        <p className="ev-typed">
          <q className="ev-q">{typed}</q>
          {!done && <span className="ev-caret" aria-hidden="true" />}
        </p>
      </div>
      <p className={`ev-meta${done ? " is-done" : ""}`}>
        <a href={cur.link} target="_blank" rel="noopener noreferrer" className="ev-link">
          {cur.t}
        </a>
        <span className="ev-year">{cur.y}</span>
        <button
          type="button"
          className="save-btn"
          aria-pressed={saved.has(cur.id)}
          onClick={() => onToggleSave({ id: cur.id, t: cur.t, y: cur.y, link: cur.link })}
        >
          {saved.has(cur.id) ? t("Saved") : t("Save")}
        </button>
      </p>
    </section>
  );
}
