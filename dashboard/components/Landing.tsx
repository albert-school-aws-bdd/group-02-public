"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BgPage, Figure, LivePaper, SavedPaper, ServiceCount } from "@/lib/data";
import PaperBackground from "./PaperBackground";
import Nav from "./Nav";
import LiveEvidence from "./LiveEvidence";
import MiniCurve from "./MiniCurve";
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
  live,
  perYear,
  y0,
  services,
  total,
  candidates,
}: {
  figures: Figure[];
  bg: BgPage[];
  live: LivePaper[];
  perYear: number[];
  y0: number;
  services: ServiceCount[];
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
  const [panel, setPanel] = useState<null | "export" | "mcp" | "saved">(null);
  const closePanel = useCallback(() => setPanel(null), []);
  const [mac, setMac] = useState(false);
  const [saved, setSaved] = useState<SavedPaper[]>([]);
  const savedIds = useMemo(() => new Set(saved.map((p) => p.id)), [saved]);

  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent));
    try {
      const raw = localStorage.getItem("cf-saved");
      const a = raw ? JSON.parse(raw) : [];
      if (Array.isArray(a)) setSaved(a.filter((x) => x && typeof x.id === "string"));
    } catch {
      /* storage unavailable: saved list lives in memory only */
    }
  }, []);

  const toggleSave = useCallback((p: SavedPaper) => {
    setSaved((cur) => {
      const next = cur.some((x) => x.id === p.id) ? cur.filter((x) => x.id !== p.id) : [...cur, p];
      try {
        localStorage.setItem("cf-saved", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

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
    geo.current = { dx: 0, dy: cr.top + 18 - tr.top, s: target / fs };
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

  // Search: jump to stage 2 and focus the bar (Cmd/Ctrl K, navbar icon).
  const goSearch = useCallback(() => {
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    if (!reduced && wrap && stage) {
      const top = window.scrollY + wrap.getBoundingClientRect().top;
      window.scrollTo({ top: top + wrap.offsetHeight - stage.offsetHeight, behavior: "instant" as ScrollBehavior });
      update();
    } else {
      stage?.querySelector(".search-wrap")?.scrollIntoView({ block: "center" });
    }
    window.setTimeout(() => searchRef.current?.focus(), 80);
  }, [reduced, update]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        goSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goSearch]);

  const scrollToId = (id: string) => () =>
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  const toTop = () => window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });

  const explore = scrollToId("explore");
  const chips = ["Bedrock", "genomics", "quantum", "2024", "Germany"];
  const svcLine = services;

  return (
    <>
      <Nav
        savedCount={saved.length}
        mac={mac}
        onTop={toTop}
        onSearch={goSearch}
        onExplore={explore}
        onMethod={scrollToId("method")}
        onData={() => setPanel("export")}
        onMcp={() => setPanel("mcp")}
        onSaved={() => setPanel("saved")}
      />
      <div ref={wrapRef} className={`pin${reduced ? " is-reduced" : ""}`}>
        <div ref={stageRef} className="stage" style={{ "--a": 0, "--b": 0 } as React.CSSProperties}>
          <PaperBackground pages={bg} />
          <div className="veil" aria-hidden="true" />
          <div className="cue" aria-hidden="true">
            <span>Scroll</span>
            <span className="cue-line" />
          </div>
          <div className="stage-col col">
            <div className="s1">
              <h1 ref={titleRef} className="title">
                Who actually ran their research on AWS ?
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
                    </dt>
                    <dd className="fig-n">
                      <CountUp value={f.value} run={ready && !reduced} />
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="tools" data-on={toolsOn || reduced ? "true" : "false"}>
              <Search ref={searchRef} total={total} beamActive={toolsOn || reduced} animate={!reduced} saved={savedIds} onToggleSave={toggleSave} />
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
              <div className="chips">
                <span className="chips-l">Try:</span>
                {chips.map((c) => (
                  <button key={c} type="button" className="chip" onClick={() => searchRef.current?.fill(c)}>
                    {c}
                  </button>
                ))}
              </div>
              <LiveEvidence papers={live} active={toolsOn || reduced} reduced={reduced} saved={savedIds} onToggleSave={toggleSave} />
              <div className={`curve-wrap${toolsOn || reduced ? " is-on" : ""}`}>
                <MiniCurve values={perYear} y0={y0} />
              </div>
              <p className="svc-line">
                {svcLine.map((x, i) => (
                  <span key={x.name}>
                    {i ? " · " : null}
                    <span className="svc">
                      {x.name} <b>{x.n}</b>
                    </span>
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
      </div>

      <SidePanel open={panel === "export"} title="Export" label="Export data" onClose={closePanel} />
      <SidePanel open={panel === "mcp"} title="Connect MCP" label="Connect through MCP" onClose={closePanel} />
      <SidePanel open={panel === "saved"} title={`Saved (${saved.length})`} label="Saved papers" onClose={closePanel}>
        {saved.length === 0 ? (
          <p className="saved-empty">No saved papers yet. Use Save on the evidence sample or on a search result to keep a paper here.</p>
        ) : (
          <ul className="saved-list">
            {saved.map((p) => (
              <li key={p.id} className="saved-item">
                <a href={p.link} target="_blank" rel="noopener noreferrer" className="saved-t">
                  {p.t}
                </a>
                <span className="saved-y">{p.y}</span>
                <button type="button" className="save-btn" onClick={() => toggleSave(p)} aria-label={`Remove ${p.t} from saved`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </SidePanel>
    </>
  );
}
