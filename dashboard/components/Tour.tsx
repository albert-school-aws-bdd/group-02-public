"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { loadPapers } from "@/lib/papers-cache";
import { countBy, fmt, monthShort, type Paper } from "@/lib/explore";
import { useT } from "@/lib/i18n/react";
import type { Key, T } from "@/lib/i18n";
import { ML_SERVICES, takeCountries, yearRows } from "@/lib/takeaways";
import { takeStackPair } from "@/lib/tourdata";

type Totals = { candidates: number; text_read: number; confirmed: number };
type Data = { papers: Paper[]; totals: Totals; y0: number; y1: number; dataYear: number; mon: string; goldN: number | null; paperId: string };
type Ctx = { sleep: (ms: number) => Promise<void>; alive: () => boolean; reduced: boolean };
type Step = {
  id: string;
  path: (d: Data) => string;
  title: Key;
  text: (d: Data, t: T) => string;
  /** Elements of the spotlight: the first visible match of each selector ("*" in front: every visible match). */
  sel: string[];
  /** Selectors added to the spotlight once `after` has run (the hover card, the search results...). */
  sel2?: string[];
  /** Height reserved under the target for something that appears later (the hover card). */
  extra?: number;
  /** Runs before the target is looked for (jump to the search stage). */
  prep?: (c: Ctx) => void;
  /** Runs once the spotlight is on the target (open the hover card, type a query); the spotlight is then measured again. */
  after?: (c: Ctx) => Promise<void>;
  leave?: () => void;
  /** No dimming around the spotlight (a step that shows its own overlay). */
  clear?: boolean;
  final?: boolean;
};

const SEEN = "cf-tour-seen";
const remember = () => {
  try {
    window.localStorage.setItem(SEEN, "1");
  } catch {
    /* private mode */
  }
};
const seen = () => {
  try {
    return window.localStorage.getItem(SEEN) === "1";
  } catch {
    return true;
  }
};

const EXAMPLE = "genomics Batch since 2022";
const fire = (name: string, detail?: unknown) => window.dispatchEvent(new CustomEvent(name, { detail }));
const SCREEN = ".screens main";

// Every number in a caption is computed from the data when the tour starts.
const STEPS: Step[] = [
  {
    id: "question",
    path: () => "/",
    sel: [".stage-col .figures"],
    title: "The question",
    text: (d, t) => t("{c} papers mention AWS, but most only name it in passing. We read {r} full texts so far and confirmed {k} that really used it.", { c: fmt(d.totals.candidates), r: fmt(d.totals.text_read), k: fmt(d.totals.confirmed) }),
  },
  {
    id: "search",
    path: () => "/",
    sel: [".stage-col .search-wrap"],
    sel2: [".stage-col .search-wrap", ".stage-col .results"],
    title: "Search in plain words",
    text: (_d, t) => t("Type it in English, for example “genomics Batch since 2022”. It turns into filters you can see before you go."),
    prep: () => fire("cf:tour-search", { stage: true }),
    after: async (c) => {
      if (c.reduced) fire("cf:tour-search", { q: EXAMPLE });
      else
        for (let i = 1; i <= EXAMPLE.length && c.alive(); i++) {
          fire("cf:tour-search", { q: EXAMPLE.slice(0, i) });
          await c.sleep(34);
        }
      await c.sleep(450);
    },
    leave: () => fire("cf:tour-search", { q: "" }),
  },
  {
    id: "hub",
    path: () => "/",
    sel: ["#hub .tiles"],
    title: "Pick a question",
    text: (d, t) => t("Each section answers one question with one chart and the papers behind it. Hover or press and hold a key fact to see sentences from the {n} confirmed papers.", { n: fmt(d.papers.length) }),
  },
  {
    id: "growth",
    path: () => "/growth",
    sel: [`${SCREEN} .cframe`],
    sel2: [`${SCREEN} .cframe`, ".why"],
    extra: 250,
    title: "Growth, and why this number",
    text: (d, t) => {
      const rows = yearRows(d.papers, d.y0, d.y1).filter((r) => r.n > 0 && r.y < d.dataYear);
      const a = rows[0];
      const b = rows[rows.length - 1];
      if (!a || !b || a.y === b.y) return t("{n} confirmed papers. Hover a bar to read the sentences behind it.", { n: fmt(d.papers.length) });
      return t("{n} confirmed papers, from {a} in {ya} to {b} in {yb}. {y} is a partial year (to {mon}). Hover a bar to read the sentences behind it.", { n: fmt(d.papers.length), a: fmt(a.n), ya: a.y, b: fmt(b.n), yb: b.y, y: d.dataYear, mon: d.mon });
    },
    after: async (c) => {
      const bars = Array.from(document.querySelectorAll<HTMLElement>(`${SCREEN} .cframe [data-why], ${SCREEN} .cframe button[data-tip]`)).filter((e) => e.getBoundingClientRect().height > 8);
      const el = bars[Math.max(0, bars.length - 2)] || bars[0];
      if (!el) return;
      fire("cf:why", el);
      await c.sleep(c.reduced ? 120 : 420);
    },
    leave: () => fire("cf:why-close"),
  },
  {
    id: "services",
    path: () => "/services",
    sel: [`${SCREEN} .blk:has(.ml-grid)`],
    title: "Machine learning and generative AI",
    text: (d, t) => {
      const ml = d.papers.filter((p) => p.svcS.some((s) => ML_SERVICES.includes(s)));
      const top = countBy(ml, (p) => p.svcS.filter((s) => ML_SERVICES.includes(s)))[0];
      return t("{n} papers ({p}%) name a machine learning or generative AI service. {top} leads with {k}; the small charts show each one per year.", { n: fmt(ml.length), p: Math.round((ml.length / Math.max(1, d.papers.length)) * 100), top: top ? top.key : "", k: top ? fmt(top.n) : "0" });
    },
  },
  {
    id: "stack",
    path: () => "/stack",
    sel: [`${SCREEN} .blk`],
    title: "Services used together",
    text: (d, t) => {
      const top = takeStackPair(d.papers);
      return top ? t("{pair} are named together in {n} papers, the most common pair. Click a cell to list the papers.", { pair: top.pair.replace("|", ` ${t("and")} `), n: fmt(top.n) }) : t("{n} confirmed papers. Hover a bar to read the sentences behind it.", { n: fmt(d.papers.length) });
    },
  },
  {
    id: "countries",
    path: () => "/countries",
    sel: [`${SCREEN} svg[role=group]`],
    title: "Countries",
    text: (d, t) => takeCountries(d.papers, t),
  },
  {
    id: "open",
    path: () => "/open-data",
    sel: [`${SCREEN} .blk:has(.odl)`],
    title: "Open data and credits",
    text: (d, t) => t("{od} papers used AWS open data and {cr} received AWS credits. Every bar opens the list of papers behind it.", { od: fmt(d.papers.filter((p) => p.cat.includes("D")).length), cr: fmt(d.papers.filter((p) => p.cat.includes("C")).length) }),
  },
  {
    id: "proof",
    path: (d) => `/papers/${encodeURIComponent(d.paperId)}`,
    sel: [`${SCREEN} .pd`],
    title: "Every paper has its proof",
    text: (d, t) => t("Each of the {n} papers opens onto the sentence that shows AWS was used, with a link to the paper, the date we read it and the AI model that read it.", { n: fmt(d.papers.length) }),
  },
  {
    id: "check",
    path: () => "/check",
    sel: [`${SCREEN} .chk-grid`],
    title: "Check a paper",
    text: (d, t) => t("Paste a DOI or drop a PDF. We say whether the paper is among our {c} candidates and what we found in it. A PDF never leaves your computer.", { c: fmt(d.totals.candidates) }),
  },
  {
    id: "compare",
    path: () => "/compare",
    sel: [`${SCREEN} .cmp-pick`, `*${SCREEN} .cmp-side`],
    title: "Compare",
    text: (d, t) => {
      const [a, b] = countBy(d.papers, (p) => p.fld);
      return a && b ? t("{a} ({na} papers) against {b} ({nb}), on the same scale. Pick any two fields, countries, services or periods.", { a: a.key, na: fmt(a.n), b: b.key, nb: fmt(b.n) }) : t("{n} confirmed papers. Hover a bar to read the sentences behind it.", { n: fmt(d.papers.length) });
    },
  },
  {
    id: "share",
    path: (d) => `/growth?y=${d.y0 + 3}-${d.dataYear}`,
    sel: [".share"],
    sel2: [".pass"],
    clear: true,
    title: "Share a view",
    text: (_d, t) => t("Any view becomes a card with its headline number, a mini chart and a QR code. Copy the link or save the image."),
    after: async (c) => {
      fire("cf:share", { open: true });
      await c.sleep(c.reduced ? 150 : 950);
    },
    leave: () => fire("cf:share", { open: false }),
  },
  {
    id: "method",
    path: () => "/method",
    sel: [`${SCREEN} #accuracy`],
    title: "How we count",
    text: (d, t) => (d.goldN ? t("Every number says what it is counted out of. The AI reading was checked against {n} papers labelled by two people, with precision and recall per category.", { n: fmt(d.goldN) }) : t("Every number says what it is counted out of. The AI reading is being checked against a human-labelled set, with precision and recall per category.")),
  },
  {
    id: "take",
    path: () => "/method",
    sel: [".nav"],
    final: true,
    title: "Take it with you",
    text: (_d, t) => t("Export any view as CSV or JSON, connect your AI assistant through MCP, or change the language. Titles and evidence sentences stay as published."),
  },
];

type R = { x: number; y: number; w: number; h: number };
const frames = (n: number) =>
  new Promise<void>((ok) => {
    const go = (k: number) => (k <= 0 ? ok() : requestAnimationFrame(() => go(k - 1)));
    go(n);
  });
const visible = (e: Element) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};
function groupRect(sels: string[]): R | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  let n = 0;
  for (const raw of sels) {
    const all = raw.startsWith("*");
    const sel = all ? raw.slice(1) : raw;
    const els = Array.from(document.querySelectorAll(sel)).filter(visible);
    for (const el of all ? els : els.slice(0, 1)) {
      const r = el.getBoundingClientRect();
      x0 = Math.min(x0, r.left);
      y0 = Math.min(y0, r.top);
      x1 = Math.max(x1, r.right);
      y1 = Math.max(y1, r.bottom);
      n++;
    }
  }
  return n ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}
const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

export default function Tour() {
  const t = useT();
  const router = useRouter();
  const [step, setStep] = useState<number | null>(null); // the step asked for
  const [shown, setShown] = useState<number | null>(null); // the step whose caption is on screen
  const [data, setData] = useState<Data | null>(null);
  const [spot, setSpot] = useState<R | null>(null);
  const [toast, setToast] = useState(false);
  const [phone, setPhone] = useState(false);
  const [cap, setCap] = useState<{ x: number; y: number } | null>(null);
  const [primed, setPrimed] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const block = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const token = useRef(0);
  const shownRef = useRef<number | null>(null);
  const stepRef = useRef<number | null>(null);
  const reducedRef = useRef(false);
  const rectOf = useRef<(() => R | null) | null>(null);
  const spotRef = useRef<R | null>(null);
  spotRef.current = spot;

  const log = (e: Record<string, unknown>) => {
    try {
      const w = window as unknown as { __tour?: { log: Record<string, unknown>[] } };
      (w.__tour ??= { log: [] }).log.push(e);
    } catch {
      /* ignore */
    }
  };

  const start = useCallback(async () => {
    remember();
    setToast(false);
    lastFocus.current = document.activeElement as HTMLElement | null;
    try {
      const [papers, meta, gold] = await Promise.all([loadPapers(), fetch("/data/meta.json").then((r) => r.json()), fetch("/data/gold.json").then((r) => r.json()).catch(() => null)]);
      const ys = papers.map((p) => p.y);
      const pick = papers.find((p) => p.cat.includes("U") && p.s.length >= 100 && p.s.length <= 240 && p.y < 2026 && /^h/i.test(String(p.conf))) || papers.find((p) => p.cat.includes("U")) || papers[0];
      const d: Data = {
        papers,
        totals: meta.totals,
        y0: Math.min(...ys),
        y1: Math.max(...ys),
        dataYear: Number(String(meta.data_to).slice(0, 4)) || Math.max(...ys),
        mon: monthShort(meta.data_to),
        goldN: gold && gold.status === "scored" && typeof gold.n === "number" ? gold.n : null,
        paperId: pick.id,
      };
      setData(d);
      // everything the tour will visit is requested now, so each step finds its page ready
      for (const p of new Set(STEPS.map((s) => s.path(d)))) {
        try {
          router.prefetch(p);
        } catch {
          /* ignore */
        }
      }
      reducedRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setSpot({ x: 0, y: 0, w: window.innerWidth, h: window.innerHeight });
      setPrimed(false);
      setShown(null);
      shownRef.current = null;
      stepRef.current = 0;
      setStep(0);
    } catch {
      /* the tour needs the data; stay closed */
    }
  }, [router]);

  const close = useCallback(() => {
    token.current++;
    const s = stepRef.current !== null ? STEPS[stepRef.current] : null;
    s?.leave?.();
    stepRef.current = null;
    shownRef.current = null;
    setStep(null);
    setShown(null);
    setSpot(null);
    setPrimed(false);
    document.documentElement.classList.remove("tour-on");
    lastFocus.current?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    const on = () => start();
    window.addEventListener("cf:tour", on);
    return () => window.removeEventListener("cf:tour", on);
  }, [start]);

  // offered once, on the first visit, on the landing page
  useEffect(() => {
    if (window.location.pathname !== "/" || seen()) return;
    const id = window.setTimeout(() => setToast(true), 5000);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 700px)");
    const sync = () => setPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (step === null) return;
    document.documentElement.classList.add("tour-on");
    return () => document.documentElement.classList.remove("tour-on");
  }, [step === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the step runner: navigate, wait, scroll, measure, then move the spotlight once ----
  useEffect(() => {
    if (step === null || !data) return;
    const my = ++token.current;
    const alive = () => token.current === my && stepRef.current === step;
    const reduced = reducedRef.current;
    const s = STEPS[step];
    const sleep = (ms: number) => new Promise<void>((ok) => window.setTimeout(ok, ms));
    const ctx: Ctx = { sleep, alive, reduced };
    const t0 = performance.now();
    const isPhone = window.innerWidth <= 700;
    const pad = isPhone ? 6 : 8;
    const topOff = isPhone ? 68 : 92;
    const reserve = isPhone ? 262 : 252;

    const waitFor = async <V,>(f: () => V | null | false, ms: number): Promise<V | null> => {
      const end = performance.now() + ms;
      for (;;) {
        if (!alive()) return null;
        const v = f();
        if (v) return v;
        if (performance.now() > end) return null;
        await frames(1);
      }
    };

    const scrollTo = async (to: number, instant: boolean) => {
      const from = window.scrollY;
      const delta = to - from;
      if (Math.abs(delta) < 2) return;
      if (reduced || instant || Math.abs(delta) > window.innerHeight * 3) {
        window.scrollTo({ top: to, behavior: "instant" as ScrollBehavior });
        await frames(2);
        return;
      }
      const dur = Math.min(380, 200 + Math.abs(delta) * 0.2);
      const a = performance.now();
      await new Promise<void>((ok) => {
        const tick = (now: number) => {
          if (!alive()) return ok();
          const p = Math.min(1, (now - a) / dur);
          window.scrollTo({ top: from + delta * ease(p), behavior: "instant" as ScrollBehavior });
          if (p < 1) requestAnimationFrame(tick);
          else ok();
        };
        requestAnimationFrame(tick);
      });
    };

    /** Same rectangle for 3 frames in a row (fonts, charts and images have settled). */
    const settle = async (sels: string[]) => {
      let last = "";
      let same = 0;
      const end = performance.now() + 1200;
      while (alive() && performance.now() < end) {
        const r = groupRect(sels);
        const k = r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)}` : "";
        same = k && k === last ? same + 1 : 0;
        last = k;
        if (same >= 3) return r;
        await frames(1);
      }
      return groupRect(sels);
    };

    const toSpot = (r: R, clip: boolean): R => {
      let h = r.h;
      if (clip) h = Math.max(56, Math.min(r.h, window.innerHeight - reserve - r.y));
      return { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: h + pad * 2 };
    };

    // the spotlight closes on its own centre while the next page is prepared, then opens on the new target:
    // the old rectangle never sits over a page it does not belong to
    const old = spotRef.current;
    if (shownRef.current !== null && old && old.w > 0) setSpot({ x: old.x + old.w / 2, y: old.y + old.h / 2, w: 0, h: 0 });

    (async () => {
      const path = s.path(data);
      const wantPath = path.split("?")[0];
      let navigated = false;
      if (window.location.pathname !== wantPath || (path.includes("?") && window.location.search !== path.slice(path.indexOf("?")))) {
        navigated = true;
        router.push(path);
        await waitFor(() => window.location.pathname === wantPath, 8000);
        if (!alive()) return;
      }
      s.prep?.(ctx);
      const found = await waitFor(() => groupRect(s.sel), 8000);
      if (!alive()) return;
      if (!found) {
        log({ step, id: s.id, ok: false });
        setShown(step);
        shownRef.current = step;
        setSpot(null);
        return;
      }
      await (document.fonts?.ready ?? Promise.resolve());
      await frames(2);
      if (!alive()) return;
      await settle(s.sel);
      if (!alive()) return;
      const tReady = Math.round(performance.now() - t0);

      // scroll the target into the free part of the window (nothing to do for the fixed navbar)
      const el0 = document.querySelector(s.sel[0].replace(/^\*/, ""));
      const fixed = !!el0?.closest(".nav");
      let r = groupRect(s.sel);
      if (r && !fixed) {
        const need = r.h + (s.extra || 0);
        const free = window.innerHeight - topOff - reserve;
        const place = need <= free ? topOff + (free - need) / 2 : topOff;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const to = Math.max(0, Math.min(max, window.scrollY + r.y - place));
        await scrollTo(to, navigated); // after a page change the spotlight is closed, so the jump is not seen
        if (!alive()) return;
        await frames(2);
        await settle(s.sel);
        if (!alive()) return;
      }
      r = groupRect(s.sel);
      if (!r) return;
      rectOf.current = () => {
        const g = groupRect(s.sel2 && shownRef.current === step ? s.sel2 : s.sel);
        return g;
      };
      const first = toSpot(r, true);
      // one commit: the caption text and the spotlight move together
      setSpot(first);
      setShown(step);
      shownRef.current = step;
      const ms = Math.round(performance.now() - t0);
      log({ step, id: s.id, ok: true, navigated, ms, ready: tReady, rect: first });
      if (!s.after) return;
      await s.after(ctx);
      if (!alive()) return;
      await frames(2);
      const r2 = await settle(s.sel2 || s.sel);
      if (r2 && alive()) setSpot(toSpot(r2, !s.sel2));
    })();
    return () => {
      // a new step or closing: the next run takes over (leave actions run for the step being left)
      if (stepRef.current !== step) s.leave?.();
    };
  }, [step, data, router]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep the spotlight on its target when the window is resized
  useEffect(() => {
    if (step === null) return;
    let id = 0;
    const on = () => {
      window.clearTimeout(id);
      id = window.setTimeout(() => {
        const s = STEPS[step];
        const r = groupRect(shownRef.current === step && s.sel2 ? s.sel2 : s.sel);
        if (!r) return;
        const pad = window.innerWidth <= 700 ? 6 : 8;
        const clip = !s.sel2;
        const h = clip ? Math.max(56, Math.min(r.h, window.innerHeight - (window.innerWidth <= 700 ? 262 : 252) - r.y)) : r.h;
        setSpot({ x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: h + pad * 2 });
      }, 140);
    };
    window.addEventListener("resize", on);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("resize", on);
    };
  }, [step]);

  // caption position: under the spotlight, else above it, else beside it; on a phone a bottom sheet
  useLayoutEffect(() => {
    const c = card.current;
    if (!c || shown === null) return;
    if (phone || !spot) {
      setCap(null);
      return;
    }
    const w = c.offsetWidth;
    const h = c.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const full = spot.w > vw * 0.96 && spot.h > vh * 0.9;
    let x = cl(spot.x + spot.w / 2 - w / 2, 16, vw - w - 16);
    let y = spot.y + spot.h + 16;
    if (full) {
      x = vw - w - 24;
      y = vh - h - 24;
    } else if (y + h > vh - 16) {
      y = spot.y - h - 16;
      if (y < 72) {
        // no room above or below: beside the spotlight, else bottom right
        if (spot.x + spot.w + 16 + w <= vw - 16) {
          x = spot.x + spot.w + 16;
          y = cl(spot.y, 72, vh - h - 16);
        } else if (spot.x - 16 - w >= 16) {
          x = spot.x - 16 - w;
          y = cl(spot.y, 72, vh - h - 16);
        } else {
          x = vw - w - 24;
          y = vh - h - 24;
        }
      }
    }
    setCap({ x, y });
  }, [spot, shown, phone]);

  // after the first commit the spotlight and the caption may animate
  useEffect(() => {
    if (shown === null || primed) return;
    const id = window.setTimeout(() => setPrimed(true), 60);
    return () => window.clearTimeout(id);
  }, [shown, primed]);

  useEffect(() => {
    if (step === 0) {
      const id = window.setTimeout(() => card.current?.focus({ preventScroll: true }), 120);
      return () => window.clearTimeout(id);
    }
  }, [step, shown]);

  const goto = useCallback((fn: (s: number) => number) => {
    const cur = stepRef.current;
    if (cur === null) return;
    const nx = fn(cur);
    if (nx === cur) return;
    STEPS[cur].leave?.();
    stepRef.current = nx;
    setStep(nx);
  }, []);
  const next = useCallback(() => goto((s) => Math.min(STEPS.length - 1, s + 1)), [goto]);
  const back = useCallback(() => goto((s) => Math.max(0, s - 1)), [goto]);

  useEffect(() => {
    if (step === null) return;
    const onKey = (e: KeyboardEvent) => {
      const onBtn = (e.target as HTMLElement | null)?.closest?.("button");
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        back();
      } else if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.key) || (e.key === " " && !onBtn)) {
        e.preventDefault(); // the page does not scroll under the tour
      } else if (e.key === "Tab") {
        const f = card.current?.querySelectorAll<HTMLElement>("button:not(:disabled)");
        if (!f || !f.length) return;
        const a = f[0];
        const z = f[f.length - 1];
        const act = document.activeElement;
        if (e.shiftKey && (act === a || act === card.current || !card.current?.contains(act))) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && (act === z || !card.current?.contains(act))) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [step, next, back, close]);

  // the page behind does not scroll with the wheel or a swipe
  useEffect(() => {
    const b = block.current;
    if (!b || step === null) return;
    const stop = (e: Event) => e.preventDefault();
    b.addEventListener("wheel", stop, { passive: false });
    b.addEventListener("touchmove", stop, { passive: false });
    return () => {
      b.removeEventListener("wheel", stop);
      b.removeEventListener("touchmove", stop);
    };
  }, [step === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const cur = shown !== null ? STEPS[shown] : null;
  const loading = step !== null && step !== shown;
  const prepared = step !== null && data;
  const total = STEPS.length;

  return (
    <>
      {toast && step === null ? (
        <div className="tour-toast" role="status">
          <p>{t("New here? Take the 60-second tour.")}</p>
          <button type="button" className="tour-b tour-b-fill" onClick={start}>
            {t("Start")}
          </button>
          <button
            type="button"
            className="tour-x"
            aria-label={t("Dismiss")}
            onClick={() => {
              remember();
              setToast(false);
            }}
          >
            ×
          </button>
        </div>
      ) : null}
      {prepared ? (
        <div className={`tour${primed ? " is-primed" : ""}`}>
          <div ref={block} className="tour-block" aria-hidden="true" />
          {spot ? (
            <div
              className={`tour-spot${cur?.clear ? " is-clear" : ""}${spot.w === 0 ? " is-closed" : ""}`}
              style={{ transform: `translate3d(${spot.x}px, ${spot.y}px, 0)`, width: spot.w, height: spot.h }}
              aria-hidden="true"
            />
          ) : (
            <div className="tour-dim" aria-hidden="true" />
          )}
          <div
            ref={card}
            className={`tour-card${phone ? " is-phone" : ""}${cap || phone ? " is-set" : ""}`}
            style={!phone ? { transform: cap ? `translate3d(${cap.x}px, ${cap.y}px, 0)` : `translate3d(calc(50vw - 200px), 30vh, 0)` } : undefined}
            role="dialog"
            aria-labelledby="tour-t"
            aria-describedby="tour-p"
            tabIndex={-1}
          >
            {cur ? (
              <div className="tour-in" key={shown}>
                <p className="tour-n">{t("Step {i} of {n}", { i: shown! + 1, n: total })}</p>
                <h2 className="tour-t" id="tour-t">
                  {t(cur.title)}
                </h2>
                <p className="tour-p" id="tour-p" aria-live="polite">
                  {cur.text(data, t)}
                </p>
              </div>
            ) : (
              <div className="tour-in">
                <p className="tour-n">{t("Step {i} of {n}", { i: 1, n: total })}</p>
                <p className="tour-p">{t("Loading…")}</p>
              </div>
            )}
            <ol className="tour-dots" aria-hidden="true">
              {STEPS.map((_, i) => (
                <li key={i} className={i === (step ?? 0) ? "is-on" : i < (step ?? 0) ? "is-done" : ""} />
              ))}
            </ol>
            <div className="tour-act">
              {cur?.final ? (
                <>
                  <button
                    type="button"
                    className="tour-b tour-b-fill"
                    onClick={() => {
                      close();
                      fire("cf:panel", "mcp");
                    }}
                  >
                    {t("Connect MCP")}
                  </button>
                  <button type="button" className="tour-b tour-b-fill" onClick={close}>
                    {t("Finish")}
                  </button>
                </>
              ) : (
                <button type="button" className="tour-b tour-b-fill" onClick={next} aria-busy={loading}>
                  {t("Next")}
                </button>
              )}
              <button type="button" className="tour-b" onClick={back} disabled={step === 0}>
                {t("Back")}
              </button>
              {cur?.final ? null : (
                <button type="button" className="tour-b tour-skip" onClick={close}>
                  {t("Skip tour")}
                </button>
              )}
            </div>
            <p className="tour-k" aria-hidden="true">
              {t("Arrow keys to move, Esc to leave. Every number is computed from the data.")}
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
