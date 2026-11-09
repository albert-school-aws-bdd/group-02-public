"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { countBy, derive, emptyFilters, fromHash, matches, toHash, type Filters, type Funnel, type Meta, type Paper } from "@/lib/explore";
import FilterBar from "./explore/FilterBar";
import Explorer from "./explore/Explorer";
import PaperPanel from "./explore/PaperPanel";
import { Geo } from "./explore/Geo";
import { Credits, Method, Usage } from "./explore/Story2";
import { Fields, Growth, Services } from "./explore/Story1";
import type { Ctx, Pick } from "./explore/ui";

let cache: Promise<Paper[]> | null = null;
const load = () =>
  (cache ??= fetch("/data/papers.json")
    .then((r) => r.json() as Promise<Record<string, unknown>[]>)
    .then((a) => a.map(derive)));

export default function Explore({ funnel, meta }: { funnel: Funnel[]; meta: Meta }) {
  const y0 = Math.min(...funnel.map((r) => r.y));
  const y1 = Math.max(...funnel.map((r) => r.y));
  const builtYear = Number(meta.built.slice(0, 4)) || y1;
  const [papers, setPapers] = useState<Paper[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [f, setFState] = useState<Filters>(() => emptyFilters(y0, y1));
  const [openId, setOpenId] = useState<string | null>(null);
  const hydrated = useRef(false);
  const holder = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);

  const setF = useCallback((fn: (c: Filters) => Filters) => setFState((c) => fn(c)), []);

  // filters from the hash, once, and again if the hash is edited by hand
  useEffect(() => {
    const read = () => {
      const h = fromHash(window.location.hash, y0, y1);
      if (h) setFState(h);
    };
    read();
    hydrated.current = true;
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [y0, y1]);

  useEffect(() => {
    if (!hydrated.current) return;
    const h = toHash(f, y0, y1);
    try {
      if (h) {
        if (window.location.hash !== h) window.history.replaceState(null, "", h);
      } else if (window.location.hash.startsWith("#f=")) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    } catch {
      /* some embeds forbid history changes */
    }
  }, [f, y0, y1]);

  // load the papers when the visitor gets near the story (or arrives with filters in the link)
  useEffect(() => {
    const go = () => load().then(setPapers).catch(() => setFailed(true));
    if (window.location.hash.startsWith("#f=")) {
      go();
      return;
    }
    const el = holder.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      go();
      return;
    }
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (go(), io.disconnect()), { rootMargin: "1800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const fp = useMemo(() => (papers ? papers.filter((p) => matches(p, f)) : []), [papers, f]);
  const opts = useMemo(() => {
    if (!papers) return { fields: [], countries: [], services: [] };
    return {
      fields: countBy(papers, (p) => p.fld).map((c) => c.key),
      countries: countBy(papers, (p) => p.cty).map((c) => c.key).sort((a, b) => a.localeCompare(b)),
      services: countBy(papers, (p) => p.svcS).slice(0, 80).map((c) => c.key),
    };
  }, [papers]);

  const pick: Pick = useCallback((patch) => {
    setFState((c) => ({ ...c, ...patch, x: { ...c.x, ...(patch.x || {}) } }));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        document.getElementById("explorer")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      }),
    );
  }, []);

  const open = useCallback((id: string) => setOpenId(id), []);
  const paper = useMemo(() => (papers && openId ? papers.find((p) => p.id === openId) || null : null), [papers, openId]);
  const ctx: Ctx = { fp, all: papers || [], f, pick, open, y0, y1, builtYear };

  // one tooltip for the whole story, read from data-tip
  const onMove = (e: React.PointerEvent) => {
    const t = tip.current;
    if (!t) return;
    if (e.pointerType === "touch") return;
    const el = (e.target as HTMLElement).closest?.("[data-tip]") as HTMLElement | null;
    if (!el) {
      t.style.opacity = "0";
      return;
    }
    const txt = el.getAttribute("data-tip") || "";
    if (t.textContent !== txt) t.textContent = txt;
    const w = t.offsetWidth;
    const x = Math.min(e.clientX + 14, window.innerWidth - w - 8);
    const y = e.clientY + 18 + 40 > window.innerHeight ? e.clientY - 44 : e.clientY + 18;
    t.style.transform = `translate3d(${Math.max(8, x)}px, ${y}px, 0)`;
    t.style.opacity = "1";
  };

  if (!papers) {
    return (
      <div id="explore" ref={holder} className="explore explore-wait">
        <div className="col">
          <p className="empty">{failed ? "The papers could not be loaded. Reload the page to try again." : "Loading the papers…"}</p>
        </div>
      </div>
    );
  }

  return (
    <div id="explore" className="explore" onPointerMove={onMove} onPointerLeave={() => tip.current && (tip.current.style.opacity = "0")}>
      <FilterBar f={f} setF={setF} opts={opts} count={fp.length} total={papers.length} y0={y0} y1={y1} />
      <Growth ctx={ctx} />
      <Services ctx={ctx} />
      <Fields ctx={ctx} />
      <Geo ctx={ctx} />
      <Usage ctx={ctx} />
      <Credits ctx={ctx} />
      <Method ctx={ctx} funnel={funnel} meta={meta} />
      <Explorer ctx={ctx} setF={setF} />
      <PaperPanel paper={paper} onClose={() => setOpenId(null)} />
      <div ref={tip} className="tip" role="tooltip" aria-hidden="true" />
    </div>
  );
}
