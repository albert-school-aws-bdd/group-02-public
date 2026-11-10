"use client";

import Link from "next/link";
import { createContext, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Nav from "../Nav";
import Footer from "../Footer";
import Palette from "../Palette";
import WhyLayer from "../WhyCard";
import { useLang, useT } from "@/lib/i18n/react";
import type { T as TFn } from "@/lib/i18n";
import { WHY_SEL, whyDry } from "@/lib/why";
import SitePanels, { type PanelName } from "../SitePanels";
import PaperPanel from "../explore/PaperPanel";
import ShareCard from "../ShareCard";
import { viewCore } from "@/lib/viewcore";
import { toggleSaved, useSaved } from "@/lib/saved";
import { loadPapers, cachedPapers } from "@/lib/papers-cache";
import {
  STRICT_TIP,
  X_LABEL,
  catName,
  countBy,
  edgeName,
  emptyFilters,
  fmt,
  fromParams,
  isDefault,
  matches,
  monthShort,
  toParams,
  type Cat,
  type Filters,
  type Funnel,
  type Meta,
  type Paper,
} from "@/lib/explore";
import { ChartMetaCtx, type ChartMeta, type Ctx } from "../explore/ui";
import { dateTxt, latestRelease, type Gold, type Release } from "@/lib/gold";

export type Opts = { fields: string[]; countries: string[]; services: string[]; datasets: { slug: string; name: string }[] };

type Value = {
  funnel: Funnel[];
  meta: Meta;
  y0: number;
  y1: number;
  dataYear: number;
  mon: string;
  f: Filters;
  papers: Paper[] | null;
  failed: boolean;
  opts: Opts;
  ctx: Ctx;
  hrefTo: (path: string, patch?: Partial<Omit<Filters, "x">> & { x?: Record<string, string> }) => string;
};

const ScreenCtx = createContext<Value | null>(null);
export const useScreen = () => {
  const v = useContext(ScreenCtx);
  if (!v) throw new Error("useScreen outside the screens shell");
  return v;
};

const TITLES: Record<string, import("@/lib/i18n").Key> = {
  "/growth": "Growth",
  "/services": "Services",
  "/fields": "Fields",
  "/countries": "Countries and institutions",
  "/usage": "What AWS is used for",
  "/funding": "Credits and funding",
  "/method": "Method and coverage",
  "/papers": "Papers",
  "/credits": "AWS credits",
  "/open-data": "AWS open data",
  "/stack": "Services used together",
  "/releases": "Data releases",
  "/check": "Check a paper",
  "/compare": "Compare",
};

const CATS: Cat[] = ["", "U", "D", "C", "D!", "C!"];
const merge = (c: Filters, patch: Partial<Omit<Filters, "x">> & { x?: Record<string, string> }): Filters => ({ ...c, ...patch, x: { ...c.x, ...(patch.x || {}) } });

export default function Shell({ funnel, meta, gold, releases, children }: { funnel: Funnel[]; meta: Meta; gold: Gold; releases: Release[]; children: React.ReactNode }) {
  const release = latestRelease(releases);
  return (
    <Suspense fallback={<Chrome plain release={release}>{<div className="col screen"><p className="empty"><LoadingText /></p></div>}</Chrome>}>
      <Inner funnel={funnel} meta={meta} gold={gold} releases={releases}>
        {children}
      </Inner>
    </Suspense>
  );
}

/** Navbar, panels and footer shared by every screen. */
function Chrome({
  plain,
  release,
  papersHref = "/papers",
  methodHref = "/method",
  children,
  onSearch,
}: {
  plain?: boolean;
  release: Release;
  papersHref?: string;
  methodHref?: string;
  children: React.ReactNode;
  onSearch?: () => void;
}) {
  const router = useRouter();
  const saved = useSaved();
  const [panel, setPanel] = useState<PanelName>(null);
  const closePanel = useCallback(() => setPanel(null), []);
  const [mac, setMac] = useState(false);
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)), []);
  const [pal, setPal] = useState(false);
  const closePal = useCallback(() => setPal(false), []);
  const search = onSearch ?? (() => setPal(true));
  // other parts of a screen (the Export button in the filter bar) ask for a panel through this event
  useEffect(() => {
    const on = (e: Event) => setPanel((e as CustomEvent<PanelName>).detail);
    window.addEventListener("cf:panel", on);
    return () => window.removeEventListener("cf:panel", on);
  }, []);
  useEffect(() => {
    if (plain) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <>
      <Nav
        savedCount={saved.length}
        mac={mac}
        onTop={() => router.push("/")}
        onSearch={search}
        papersHref={papersHref}
        methodHref={methodHref}
        onMcp={() => setPanel("mcp")}
        onExport={() => setPanel("export")}
        onSaved={() => setPanel("saved")}
      />
      <div className="nav-spacer" aria-hidden="true" />
      {children}
      {plain ? null : <Palette open={pal} onClose={closePal} />}
      <SitePanels panel={panel} onClose={closePanel} saved={saved} onToggleSave={toggleSaved} release={release} />
      <Footer release={release} />
    </>
  );
}

function LoadingText() {
  return <>{useT()("Loading…")}</>;
}

function Inner({ funnel, meta, gold, releases, children }: { funnel: Funnel[]; meta: Meta; gold: Gold; releases: Release[]; children: React.ReactNode }) {
  const t = useT();
  const release = useMemo(() => latestRelease(releases), [releases]);
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const y0 = Math.min(...funnel.map((r) => r.y));
  const y1 = Math.max(...funnel.map((r) => r.y));
  const dataYear = Number(meta.data_to.slice(0, 4)) || y1;
  const mon = monthShort(meta.data_to);
  const isMethod = pathname === "/method";
  const isPaperPage = /^\/papers\/[^/]+/.test(pathname);
  const isReleases = pathname === "/releases";
  const isTool = pathname === "/check" || pathname === "/compare";

  const [papers, setPapers] = useState<Paper[] | null>(() => cachedPapers());
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (papers || isPaperPage || isReleases) return; // a paper page carries its own data
    loadPapers().then(setPapers).catch(() => setFailed(true));
  }, [papers, isPaperPage, isReleases]);

  const f = useMemo(() => {
    const full = fromParams(sp, y0, y1);
    return isMethod ? { ...emptyFilters(y0, y1), y0: full.y0, y1: full.y1 } : full;
  }, [sp, y0, y1, isMethod]);
  const fRef = useRef(f);
  fRef.current = f;
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  const hrefTo = useCallback(
    (path: string, patch?: Partial<Omit<Filters, "x">> & { x?: Record<string, string> }) => {
      const nf = patch ? merge(fRef.current, patch) : fRef.current;
      const q = toParams(nf, y0, y1, path === "/method" ? ["y"] : undefined).toString();
      return q ? `${path}?${q}` : path;
    },
    [y0, y1],
  );
  const set = useCallback((patch: Partial<Omit<Filters, "x">> & { x?: Record<string, string> }) => router.replace(hrefTo(pathRef.current, patch), { scroll: false }), [router, hrefTo]);
  const pick = useCallback(
    (patch: Partial<Omit<Filters, "x">> & { x?: Record<string, string> }) => {
      if (whyDry.on) {
        whyDry.patch = patch; // the hover card asks what this click would do
        return;
      }
      router.push(hrefTo("/papers", patch));
    },
    [router, hrefTo],
  );

  // paper side panel: ?p=<id>; opening pushes a history entry so the browser back button closes it
  const openedHere = useRef(false);
  const openId = sp.get("p");
  const open = useCallback(
    (id: string) => {
      const next = new URLSearchParams(window.location.search);
      next.set("p", id);
      openedHere.current = true;
      router.push(`${pathRef.current}?${next.toString()}`, { scroll: false });
    },
    [router],
  );
  const closePaper = useCallback(() => {
    if (openedHere.current) {
      openedHere.current = false;
      router.back();
      return;
    }
    const next = new URLSearchParams(window.location.search);
    next.delete("p");
    const q = next.toString();
    router.replace(q ? `${pathRef.current}?${q}` : pathRef.current, { scroll: false });
  }, [router]);

  const fp = useMemo(() => (papers ? papers.filter((p) => matches(p, f)) : []), [papers, f]);
  const opts = useMemo<Opts>(() => {
    if (!papers) return { fields: [], countries: [], services: [], datasets: [] };
    return {
      fields: countBy(papers, (p) => p.fld).map((c) => c.key),
      countries: countBy(papers, (p) => p.cty).map((c) => c.key).sort((a, b) => a.localeCompare(b)),
      services: countBy(papers, (p) => p.svcS).slice(0, 80).map((c) => c.key),
      datasets: [...new Map(papers.flatMap((p) => p.od.map((d) => [d.slug, d] as const))).values()],
    };
  }, [papers]);
  const paper = useMemo(() => (papers && openId ? papers.find((p) => p.id === openId) || null : null), [papers, openId]);

  const ctx: Ctx = { fp, all: papers || [], f, pick, set, open, y0, y1, dataYear, mon, gold };
  const value: Value = { funnel, meta, y0, y1, dataYear, mon, f, papers, failed, opts, ctx, hrefTo };

  // one tooltip for the whole screen, read from data-tip
  const tip = useRef<HTMLDivElement>(null);
  const onMove = (e: React.PointerEvent) => {
    const t = tip.current;
    if (!t || e.pointerType === "touch") return;
    const el = (e.target as HTMLElement).closest?.("[data-tip]") as HTMLElement | null;
    if (!el || el.matches(WHY_SEL)) {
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

  const title = TITLES[pathname] ? t(TITLES[pathname]) : "";
  const chartMeta = useMemo<ChartMeta>(() => {
    const chips = buildChips(f, y0, y1, opts.datasets, false, t).map((c) => c.label);
    return {
      screen: (TITLES[pathname] ? TITLES[pathname] : pathname.replace(/^\//, "") || "chart"),
      source: t("Source: Research Cloud Footprint, data v{v}, {date}", { v: release.version, date: dateTxt(release.date) }),
      filters: chips.length ? `${t("Filters:")} ${chips.join(" · ")}` : t("No filter: all confirmed papers"),
      gold,
    };
  }, [f, y0, y1, opts.datasets, pathname, release, gold, t]);
  const pageHref = paper ? `/papers/${encodeURIComponent(paper.id)}${hrefTo("/x").slice(2)}` : undefined;

  return (
    <ScreenCtx.Provider value={value}>
      <ChartMetaCtx.Provider value={chartMeta}>
      <Chrome release={release} papersHref={hrefTo("/papers")} methodHref={hrefTo("/method")}>
        <div className="screens" onPointerMove={onMove} onPointerLeave={() => tip.current && (tip.current.style.opacity = "0")}>
          {isPaperPage ? (
            <div className="sbar">
              <div className="col">
                <Link className="back" href={hrefTo("/papers")}>
                  <span aria-hidden="true">←</span> {t("All papers")}
                </Link>
              </div>
            </div>
          ) : isTool ? (
            <div className="sbar">
              <div className="col">
                <Link className="back" href="/#hub">
                  <span aria-hidden="true">←</span> {t("All sections")}
                </Link>
                <h1 className="screen-t">{title}</h1>
              </div>
            </div>
          ) : isReleases ? (
            <div className="sbar">
              <div className="col">
                <Link className="back" href="/method">
                  <span aria-hidden="true">←</span> {t("Method and coverage")}
                </Link>
                <h1 className="screen-t">{title}</h1>
              </div>
            </div>
          ) : (
            <ScreenBar title={title} f={f} set={set} opts={opts} y0={y0} y1={y1} method={isMethod} papersScreen={pathname === "/papers"} count={papers ? fp.length : null} total={papers ? papers.length : null} />
          )}
          {!isPaperPage && !isReleases && (pathname === "/papers" || pathname === "/compare" || (!isTool && !isDefault(f, y0, y1))) ? <ShareBar screen={pathname.replace(/^\//, "") || "home"} title={title} papers={papers} f={f} release={release} y0={y0} y1={y1} dataYear={dataYear} mon={mon} datasets={opts.datasets} /> : null}
          <main className="col screen">{children}</main>
          <PaperPanel paper={paper} onClose={closePaper} pageHref={pageHref} />
          <div ref={tip} className="tip" role="tooltip" aria-hidden="true" />
          <WhyLayer scope=".screens" base={f} all={papers} href={(patch) => hrefTo("/papers", patch)} />
        </div>
      </Chrome>
      </ChartMetaCtx.Provider>
    </ScreenCtx.Provider>
  );
}

type Patch = Partial<Omit<Filters, "x">> & { x?: Record<string, string> };

/** "Interesting view? Share it": one button, as wide as the content column, that opens the share card. */
function ShareBar({ screen, title, papers, f, release, y0, y1, dataYear, mon, datasets }: { screen: string; title: string; papers: Paper[] | null; f: Filters; release: Release; y0: number; y1: number; dataYear: number; mon: string; datasets: Opts["datasets"] }) {
  const t = useT();
  const { lang } = useLang();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const [passive, setPassive] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  // the guided tour shows the card without taking over the keyboard
  useEffect(() => {
    const on = (e: Event) => {
      const d = ((e as CustomEvent).detail || {}) as { open?: boolean };
      setPassive(!!d.open);
      setOpen(!!d.open);
    };
    window.addEventListener("cf:share", on);
    return () => window.removeEventListener("cf:share", on);
  }, []);
  const getUrl = useCallback(() => {
    const u = new URL(window.location.href);
    u.searchParams.delete("p");
    u.hash = "";
    if (lang !== "en") u.searchParams.set("lang", lang);
    return u.toString();
  }, [lang]);
  const view = useMemo(() => (open && papers ? viewCore(screen, sp, papers, y0, y1, dataYear, mon) : null), [open, papers, screen, sp, y0, y1, dataYear, mon]);
  const words = useMemo(() => buildChips(f, y0, y1, datasets, screen === "papers", t).map((c) => c.label), [f, y0, y1, datasets, screen, t]);
  return (
    <div className="col share">
      <div className="share-in">
        <p className="share-t">{t("Interesting view? Share it")}</p>
        <button type="button" className="share-b" onClick={() => { setPassive(false); setOpen(true); }} aria-haspopup="dialog" disabled={!papers}>
          {t("Share it")}
        </button>
      </div>
      <ShareCard open={open} onClose={close} view={view} filters={words} title={title} screen={screen} version={release.version} releaseDate={release.date} getUrl={getUrl} passive={passive} />
    </div>
  );
}

/** The active filters as removable chips, in plain words. */
function buildChips(f: Filters, y0: number, y1: number, datasets: Opts["datasets"], papersScreen: boolean, t: TFn) {
  const chips: { k: string; label: string; clear: Patch; cmp?: string }[] = [];
  // "Compare with...": this value becomes the first side, the other filters are shared
  const cmp = (by: string, a: string, drop: Patch) => {
    const q = toParams({ ...f, ...drop, x: { ...f.x } }, y0, y1);
    q.set("by", by);
    q.set("a", a);
    return `/compare?${q.toString()}`;
  };
  const yv = `${f.y0}-${f.y1}`;
  if (f.y0 !== y0 || f.y1 !== y1) chips.push({ k: "y", label: f.y0 === f.y1 ? String(f.y0) : `${f.y0}-${f.y1}`, clear: { y0, y1 }, cmp: f.y0 === f.y1 ? undefined : cmp("y", yv, { y0, y1 }) });
  if (f.fld) chips.push({ k: "fld", label: f.fld, clear: { fld: "" }, cmp: cmp("fl", f.fld, { fld: "" }) });
  if (f.cty) chips.push({ k: "cty", label: f.cty, clear: { cty: "" }, cmp: cmp("c", f.cty, { cty: "" }) });
  if (f.svc) chips.push({ k: "svc", label: f.svc, clear: { svc: "" }, cmp: cmp("s", f.svc, { svc: "" }) });
  if (f.svc2) chips.push({ k: "svc2", label: t("Also names: {x}", { x: f.svc2 }), clear: { svc2: "" } });
  if (f.od) chips.push({ k: "od", label: t("Open dataset: {x}", { x: datasets.find((d) => d.slug === f.od)?.name || f.od }), clear: { od: "" } });
  if (f.oc) chips.push({ k: "oc", label: f.oc === "any" ? t("Names another cloud") : t("Also names: {x}", { x: f.oc }), clear: { oc: "" } });
  if (f.cat) chips.push({ k: "cat", label: t.d(catName(f.cat)), clear: { cat: "" } });
  if (f.strict) chips.push({ k: "strict", label: t("Only clear cases"), clear: { strict: false } });
  for (const [k, v] of Object.entries(f.x)) {
    if (!v || (k === "q" && papersScreen)) continue;
    chips.push({ k: `x${k}`, label: `${t.d(X_LABEL[k])}: ${k === "edge" ? t.d(edgeName(v)) : v}`, clear: { x: { [k]: "" } } });
  }
  return chips;
}

function ScreenBar({
  title,
  f,
  set,
  opts,
  y0,
  y1,
  method,
  papersScreen,
  count,
  total,
}: {
  title: string;
  f: Filters;
  set: (p: Patch) => void;
  opts: Opts;
  y0: number;
  y1: number;
  method: boolean;
  papersScreen: boolean;
  count: number | null;
  total: number | null;
}) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const yrs: number[] = [];
  for (let y = y0; y <= y1; y++) yrs.push(y);
  const dirty = !isDefault(f, y0, y1);

  const chips = buildChips(f, y0, y1, opts.datasets, papersScreen, t);

  return (
    <div className="sbar">
      <div className="col">
        <div className="sbar-top">
          <Link className="back" href="/#hub">
            <span aria-hidden="true">←</span> {t("All sections")}
          </Link>
          <div className="sbar-ctl">
            {count !== null && total !== null ? (
              <p className="fcount" aria-live="polite">
                <b>{fmt(count)}</b> {t("of {total} papers", { total: fmt(total) })}
              </p>
            ) : null}
            <button type="button" className="fbar-toggle" onClick={() => window.dispatchEvent(new CustomEvent("cf:panel", { detail: "export" }))} aria-haspopup="dialog">
              {t("Export")}
            </button>
            <button type="button" className="fbar-toggle" aria-expanded={open} aria-controls="fbar-grid" onClick={() => setOpen((o) => !o)}>
              {chips.length ? t("Filters ({n})", { n: chips.length }) : t("Filters")}
            </button>
            <button type="button" className="freset" disabled={!dirty} onClick={() => router.replace(pathname, { scroll: false })}>
              {t("Reset")}
            </button>
          </div>
        </div>
        <h1 className="screen-t">{title}</h1>
        {chips.length ? (
          <div className="chipsx-wrap">
            <span className="chipsx-l">{t("Filters:")}</span>
            <ul className="chipsx" aria-label={t("Active filters")}>
              {chips.map((c) => (
                <li key={c.k} className="chipsx-li">
                  <button type="button" onClick={() => set(c.clear)} aria-label={t("Remove filter {label}", { label: c.label })}>
                    {c.label}
                    <svg width="9" height="9" viewBox="0 0 14 14" aria-hidden="true">
                      <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="2" fill="none" />
                    </svg>
                  </button>
                  {c.cmp ? (
                    <Link className="chip-cmp" href={c.cmp} aria-label={t("Compare {label} with another", { label: c.label })}>
                      {t("Compare with…")}
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div id="fbar-grid" className={`fgrid${open ? " is-open" : ""}`}>
          <span className="fyears">
            <select aria-label={t("From year")} value={f.y0} onChange={(e) => set({ y0: +e.target.value, y1: Math.max(+e.target.value, f.y1) })}>
              {yrs.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <span aria-hidden="true">{t("to")}</span>
            <select aria-label={t("To year")} value={f.y1} onChange={(e) => set({ y1: +e.target.value, y0: Math.min(+e.target.value, f.y0) })}>
              {yrs.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </span>
          {method ? (
            <p className="fnote">{t("Method uses the year range only.")}</p>
          ) : (
            <>
              <select aria-label={t("Field")} value={f.fld} onChange={(e) => set({ fld: e.target.value })}>
                <option value="">{t("All fields")}</option>
                {(opts.fields.includes(f.fld) || !f.fld ? opts.fields : [f.fld, ...opts.fields]).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              <select aria-label={t("Country of the first author")} value={f.cty} onChange={(e) => set({ cty: e.target.value })}>
                <option value="">{t("All countries")}</option>
                {(opts.countries.includes(f.cty) || !f.cty ? opts.countries : [f.cty, ...opts.countries]).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              <select aria-label={t("Service")} value={f.svc} onChange={(e) => set({ svc: e.target.value })}>
                <option value="">{t("All services")}</option>
                {(opts.services.includes(f.svc) || !f.svc ? opts.services : [f.svc, ...opts.services]).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              <select aria-label={t("Category")} value={f.cat} onChange={(e) => set({ cat: e.target.value as Cat })}>
                {CATS.map((c) => (
                  <option key={c} value={c}>
                    {t.d(catName(c))}
                  </option>
                ))}
              </select>
              <span className="seg-wrap">
                <span className="seg" role="group" aria-label={t("Which cases to count")}>
                  <button type="button" aria-pressed={f.strict} onClick={() => set({ strict: true })}>
                    {t("Only clear cases")}
                  </button>
                  <button type="button" aria-pressed={!f.strict} onClick={() => set({ strict: false })}>
                    {t("Include borderline cases")}
                  </button>
                </span>
                <button type="button" className="info" data-tip={t.d(STRICT_TIP)} aria-label={t("What is a borderline case? {tip}", { tip: t.d(STRICT_TIP) })} title={t.d(STRICT_TIP)}>
                  i
                </button>
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
