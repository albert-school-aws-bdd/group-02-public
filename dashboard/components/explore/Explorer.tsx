"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { fmt, type Paper } from "@/lib/explore";
import { toggleSaved, useSaved } from "@/lib/saved";
import { CatTags, ConfBadge } from "./PaperPanel";
import { useT } from "@/lib/i18n/react";
import { Empty, Evidence, type Ctx } from "./ui";

const PAGE = 20;
type Sort = "new" | "old" | "az";

export function PaperRow({ p, open, saved }: { p: Paper; open: (id: string) => void; saved: boolean }) {
  const t = useT();
  return (
    <li className="pr">
      <span className="pr-y">{p.y}</span>
      <div className="pr-main">
        <button type="button" className="pr-t" onClick={() => open(p.id)}>
          {p.t}
        </button>
        <p className="pr-m">
          <CatTags p={p} />
          <ConfBadge conf={p.conf} />
          <span>{[p.venue, p.svcS.slice(0, 3).join(", ")].filter(Boolean).join(" · ")}</span>
        </p>
        <p className="pr-e">
          <Evidence p={p} />
        </p>
      </div>
      <button
        type="button"
        className="save-btn pr-s"
        aria-pressed={saved}
        onClick={() => toggleSaved({ id: p.id, t: p.t, y: p.y, link: p.link })}
        aria-label={t(saved ? "Remove from saved: {title}" : "Save: {title}", { title: p.t })}
      >
        {saved ? t("Saved") : t("Save")}
      </button>
    </li>
  );
}

const CONF_RANK: Record<string, number> = { High: 0, Medium: 1, Low: 2 };

/** The ten most reliable matching papers (highest confidence, then newest), with a link to the full list. */
export function TopPapers({ ctx, seeAll }: { ctx: Ctx; seeAll: string }) {
  const t = useT();
  const saved = useSaved();
  const ids = useMemo(() => new Set(saved.map((x) => x.id)), [saved]);
  const top = useMemo(
    () => [...ctx.fp].sort((a, b) => (CONF_RANK[a.conf] ?? 3) - (CONF_RANK[b.conf] ?? 3) || (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 10),
    [ctx.fp],
  );
  if (!top.length) return null;
  return (
    <section className="top" aria-labelledby="top-t">
      <h2 id="top-t" className="top-t">
        {t("Papers behind these numbers")}
      </h2>
      <p className="blk-note">{top.length === 1 ? t("The paper with the highest confidence. Open it to read the sentence that proves it.") : t("The {n} papers with the highest confidence, newest first. Open one to read the sentence that proves it.", { n: top.length })}</p>
      <ol className="plist">
        {top.map((p) => (
          <PaperRow key={p.id} p={p} open={ctx.open} saved={ids.has(p.id)} />
        ))}
      </ol>
      <p className="top-more">
        <Link className="btn-s" href={seeAll}>
          {t("See all {n} matching papers", { n: fmt(ctx.fp.length) })}
        </Link>
      </p>
    </section>
  );
}

export default function Explorer({ ctx }: { ctx: Ctx }) {
  const t = useT();
  const { fp, f, open, set } = ctx;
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
      if (q.trim() !== (f.x.q || "")) set({ x: { q: q.trim() } });
    }, 260);
    return () => window.clearTimeout(t);
  }, [q, f.x.q, set]);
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

  return (
    <section id="explorer" className="sec is-in">
      <p className="sec-take">{t("{n} papers match the filters. Open one to read the sentence that proves it.", { n: fmt(fp.length) })}</p>
      <div ref={topRef} className="ex-tools">
        <div className="ex-search">
          <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="7.5" cy="7.5" r="5.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <path d="M11.5 11.5L16 16" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <input id="paper-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search title, evidence, author, venue, service")} aria-label={t("Search the papers")} />
        </div>
        <select aria-label={t("Sort")} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="new">{t("Newest first")}</option>
          <option value="old">{t("Oldest first")}</option>
          <option value="az">{t("Title, A to Z")}</option>
        </select>
      </div>
      {!slice.length ? (
        <Empty>{t("No paper matches. Remove a filter or change the search text.")}</Empty>
      ) : (
        <ol className="plist" start={cur * PAGE + 1}>
          {slice.map((p) => (
            <PaperRow key={p.id} p={p} open={open} saved={savedIds.has(p.id)} />
          ))}
        </ol>
      )}
      {sorted.length > PAGE ? (
        <nav className="pager" aria-label={t("Pages")}>
          <button type="button" className="btn-s" disabled={cur === 0} onClick={() => go(cur - 1)}>
            {t("Previous")}
          </button>
          <span className="pager-n">
            {t("{a} to {b} of {c}", { a: fmt(cur * PAGE + 1), b: fmt(Math.min(sorted.length, cur * PAGE + PAGE)), c: fmt(sorted.length) })}
          </span>
          <button type="button" className="btn-s" disabled={cur >= pages - 1} onClick={() => go(cur + 1)}>
            {t("Next")}
          </button>
        </nav>
      ) : null}
    </section>
  );
}
