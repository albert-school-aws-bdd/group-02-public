"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BgPage, Figure } from "@/lib/data";
import PaperBackground from "./PaperBackground";
import Search, { type SearchHandle } from "./Search";
import SidePanel from "./SidePanel";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

function CountUp({ value, run }: { value: number; run: boolean }) {
  const [n, setN] = useState(run ? 0 : value);
  useEffect(() => {
    if (!run) {
      setN(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const dur = 1800;
    const f = (now: number) => {
      const t = clamp((now - t0) / dur);
      setN(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [value, run]);
  return <>{n.toLocaleString("en-US")}</>;
}

export default function Landing({
  figures,
  bg,
  total,
  candidates,
}: {
  figures: Figure[];
  bg: BgPage[];
  total: number;
  candidates: number;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<SearchHandle>(null);
  const geo = useRef({ dx: 0, dy: 0, s: 1 });

  const [reduced, setReduced] = useState(false);
  const [ready, setReady] = useState(false);
  const [toolsOn, setToolsOn] = useState(false);
  const [panel, setPanel] = useState<null | "export" | "mcp">(null);
  const closePanel = useCallback(() => setPanel(null), []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    setReady(true);
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Scroll-linked pin: progress 0..1 across the sticky stage.
  const update = useCallback(() => {
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    const title = titleRef.current;
    if (!wrap || !stage || !title) return;
    const range = wrap.offsetHeight - stage.offsetHeight;
    const p = range > 0 ? clamp(-wrap.getBoundingClientRect().top / range) : 0;
    const a = smooth(clamp(p / 0.45));
    const m = smooth(clamp(p / 0.62));
    const b = smooth(clamp((p - 0.38) / 0.47));
    const st = stage.style;
    st.setProperty("--a", a.toFixed(4));
    st.setProperty("--b", b.toFixed(4));
    const g = geo.current;
    title.style.transform = `translate3d(${g.dx * m}px, ${g.dy * m}px, 0) scale(${1 + (g.s - 1) * m})`;
    setToolsOn(b > 0.02);
  }, []);

  const measure = useCallback(() => {
    const stage = stageRef.current;
    const title = titleRef.current;
    if (!stage || !title) return;
    title.style.transform = "none";
    const col = stage.querySelector<HTMLElement>(".stage-col");
    if (!col) return;
    const tr = title.getBoundingClientRect();
    const cr = col.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(title).fontSize);
    const target = window.innerWidth < 640 ? 14 : 18;
    geo.current = { dx: cr.left - tr.left, dy: cr.top + 26 - tr.top, s: target / fs };
    update();
  }, [update]);

  useEffect(() => {
    if (reduced) {
      if (titleRef.current) titleRef.current.style.transform = "";
      return;
    }
    measure();
    const on = () => requestAnimationFrame(update);
    window.addEventListener("scroll", on, { passive: true });
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(measure);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", onResize);
    };
  }, [reduced, measure, update]);

  // Cmd/Ctrl K focuses the search bar from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const wrap = wrapRef.current;
        const stage = stageRef.current;
        if (!reduced && wrap && stage) {
          const top = window.scrollY + wrap.getBoundingClientRect().top;
          const end = top + wrap.offsetHeight - stage.offsetHeight;
          if (window.scrollY < end - 4 && window.scrollY >= top - stage.offsetHeight) {
            window.scrollTo({ top: end, behavior: "instant" as ScrollBehavior });
            update();
          }
        }
        requestAnimationFrame(() => searchRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reduced, update]);

  const explore = () => {
    document.getElementById("explore")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <>
      <div ref={wrapRef} className={`pin${reduced ? " is-reduced" : ""}`}>
        <div ref={stageRef} className="stage" style={{ "--a": 0, "--b": 0 } as React.CSSProperties}>
          <PaperBackground pages={bg} />
          <div className="veil" aria-hidden="true" />
          <div className="stage-col col">
            <div className="s1">
              <h1 ref={titleRef} className="title">
                Who actually ran their research on AWS?
              </h1>
              <div className="fade-a lede">
                <p>{candidates.toLocaleString("en-US")} papers mention AWS, but most only name it in passing.</p>
                <p>We read the full texts; every number traces to a sentence, a link and the date it was read.</p>
              </div>
              <dl className="figures fade-a">
                {figures.map((f) => (
                  <div className="fig" key={f.label}>
                    <dt className="fig-l">
                      {f.label}
                      {f.note ? <span className="fig-note">{f.note}</span> : null}
                    </dt>
                    <dd className="fig-n">
                      <CountUp value={f.value} run={ready && !reduced} />
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="cue" aria-hidden="true">
              <span className="cue-line" />
              <span>Scroll</span>
            </div>

            <div className="tools" data-on={toolsOn || reduced ? "true" : "false"}>
              <Search ref={searchRef} total={total} beamActive={toolsOn || reduced} animate={!reduced} />
              <div className="btns">
                <button type="button" className="btn btn-outline" onClick={explore}>
                  Explore
                </button>
                <button type="button" className="btn btn-outline" aria-haspopup="dialog" onClick={() => setPanel("export")}>
                  Export
                </button>
                <button type="button" className="btn btn-fill" aria-haspopup="dialog" onClick={() => setPanel("mcp")}>
                  Connect MCP
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <SidePanel open={panel === "export"} title="Export" label="Export data" onClose={closePanel} />
      <SidePanel open={panel === "mcp"} title="Connect MCP" label="Connect through MCP" onClose={closePanel} />
    </>
  );
}
