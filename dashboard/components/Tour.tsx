"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { loadPapers } from "@/lib/papers-cache";
import { fmt, monthShort, type Paper } from "@/lib/explore";
import { takeCountries, takeFields, takeGrowth, takeServices } from "@/lib/takeaways";

type Totals = { candidates: number; text_read: number; confirmed: number };
type Data = { papers: Paper[]; totals: Totals; y0: number; y1: number; dataYear: number; mon: string };
type Step = { path: string; sel: string; title: string; text: (d: Data) => string; hash?: string; final?: boolean };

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

// Every number in a caption is computed from the data when the tour starts.
const STEPS: Step[] = [
  {
    path: "/",
    sel: ".stage-col .title",
    title: "The question",
    text: (d) => `${fmt(d.totals.candidates)} papers mention AWS, but most only name it in passing. We read ${fmt(d.totals.text_read)} full texts so far and confirmed ${fmt(d.totals.confirmed)} that really used it.`,
  },
  {
    path: "/",
    sel: "#hub .tiles",
    hash: "hub",
    title: "Pick a question",
    text: (d) => `Each section answers one question with one chart and the papers behind it. Hover or press and hold a key fact to see sentences from the ${fmt(d.papers.length)} confirmed papers.`,
  },
  { path: "/growth", sel: ".screen .cframe, .screen .blk", title: "Growth", text: (d) => takeGrowth(d.papers, d.y0, d.y1, d.dataYear, d.mon) },
  { path: "/services", sel: ".screen .cframe, .screen .blk", title: "Services", text: (d) => takeServices(d.papers) },
  { path: "/fields", sel: ".screen .cframe, .screen .blk", title: "Fields", text: (d) => takeFields(d.papers) },
  { path: "/countries", sel: ".screen svg[role=group]", title: "Countries", text: (d) => takeCountries(d.papers) },
  {
    path: "/papers",
    sel: ".plist .pr",
    title: "Every paper has its proof",
    text: (d) => `Each of the ${fmt(d.papers.length)} papers opens onto the sentence that shows AWS was used, with a link to the paper, the date we read it and the AI model that read it.`,
  },
  {
    path: "/check",
    sel: ".chk-grid",
    final: true,
    title: "Now try it yourself",
    text: () => "Check a paper by DOI or PDF, or connect your own AI assistant to the same data through MCP.",
  },
];

export default function Tour() {
  const router = useRouter();
  const pathname = usePathname();
  const [step, setStep] = useState<number | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const [toast, setToast] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const [cardPos, setCardPos] = useState<{ top: number; left: number } | null>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const [phone, setPhone] = useState(false);

  const start = useCallback(async () => {
    remember();
    setToast(false);
    lastFocus.current = document.activeElement as HTMLElement | null;
    try {
      const [papers, meta] = await Promise.all([loadPapers(), fetch("/data/meta.json").then((r) => r.json())]);
      const ys = papers.map((p) => p.y);
      setData({ papers, totals: meta.totals, y0: Math.min(...ys), y1: Math.max(...ys), dataYear: Number(String(meta.data_to).slice(0, 4)) || Math.max(...ys), mon: monthShort(meta.data_to) });
      setStep(0);
    } catch {
      /* the tour needs the data; stay closed */
    }
  }, []);

  const close = useCallback(() => {
    setStep(null);
    setRect(null);
    lastFocus.current?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    const on = () => start();
    window.addEventListener("cf:tour", on);
    return () => window.removeEventListener("cf:tour", on);
  }, [start]);

  // offered once, on the first visit, on the landing page
  useEffect(() => {
    if (pathname !== "/" || seen()) return;
    const t = window.setTimeout(() => setToast(true), 5000);
    return () => window.clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 700px)");
    const sync = () => setPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const cur = step !== null ? STEPS[step] : null;

  // go to the screen of the step, wait for its target, scroll it into view
  useEffect(() => {
    if (!cur) return;
    if (pathname !== cur.path) {
      router.push(cur.path);
      return;
    }
    let dead = false;
    let tries = 0;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const find = () => {
      if (dead) return;
      const el = Array.from(document.querySelectorAll<HTMLElement>(cur.sel)).find((e) => e.getBoundingClientRect().height > 0);
      if (!el) {
        if (++tries < 80) window.setTimeout(find, 100);
        else setRect(null);
        return;
      }
      const r0 = el.getBoundingClientRect();
      const off = window.innerWidth <= 700 ? 84 : 110;
      window.scrollTo({ top: Math.max(0, window.scrollY + r0.top - off), behavior: reduced ? "auto" : "smooth" });
      window.setTimeout(() => !dead && measure(el), reduced ? 30 : 600);
    };
    const measure = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      const h = Math.min(r.height, window.innerHeight * 0.55);
      setRect({ top: r.top, left: r.left, width: r.width, height: h });
      sizeRef.current = el;
    };
    const sizeRef = { current: null as HTMLElement | null };
    const upd = () => sizeRef.current && measure(sizeRef.current);
    window.addEventListener("resize", upd);
    window.addEventListener("scroll", upd, { passive: true });
    setRect(null);
    find();
    return () => {
      dead = true;
      window.removeEventListener("resize", upd);
      window.removeEventListener("scroll", upd);
    };
  }, [cur, pathname, router]);

  // caption position: under the spotlight, else above it, on a phone a bottom sheet
  useLayoutEffect(() => {
    const c = card.current;
    if (!c || !cur) return;
    if (phone || !rect) {
      setCardPos(null);
      return;
    }
    const w = c.offsetWidth;
    const h = c.offsetHeight;
    const left = Math.max(16, Math.min(window.innerWidth - w - 16, rect.left + rect.width / 2 - w / 2));
    let top = rect.top + rect.height + 18;
    if (top + h > window.innerHeight - 16) top = rect.top - h - 18;
    if (top < 16) top = Math.max(16, window.innerHeight - h - 24);
    setCardPos({ top, left });
  }, [rect, cur, phone, step]);

  useEffect(() => {
    if (step === null) return;
    const t = window.setTimeout(() => card.current?.focus({ preventScroll: true }), 80);
    return () => window.clearTimeout(t);
  }, [step]);

  const next = useCallback(() => setStep((s) => (s === null ? s : Math.min(STEPS.length - 1, s + 1))), []);
  const back = useCallback(() => setStep((s) => (s === null ? s : Math.max(0, s - 1))), []);

  useEffect(() => {
    if (step === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        back();
      } else if (e.key === "Tab") {
        const f = card.current?.querySelectorAll<HTMLElement>("button");
        if (!f || !f.length) return;
        const a = f[0];
        const z = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === a || document.activeElement === card.current)) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, next, back, close]);

  return (
    <>
      {toast && step === null ? (
        <div className="tour-toast" role="status">
          <p>New here? Take the 60-second tour.</p>
          <button type="button" className="tour-b tour-b-fill" onClick={start}>
            Start
          </button>
          <button
            type="button"
            className="tour-x"
            aria-label="Dismiss"
            onClick={() => {
              remember();
              setToast(false);
            }}
          >
            ×
          </button>
        </div>
      ) : null}
      {cur && data ? (
        <div className="tour" aria-live="off">
          <div className="tour-block" aria-hidden="true" />
          {rect ? <div className="tour-spot" style={{ top: rect.top - 8, left: rect.left - 8, width: rect.width + 16, height: rect.height + 16 }} aria-hidden="true" /> : <div className="tour-dim" aria-hidden="true" />}
          <div
            ref={card}
            className={`tour-card${phone ? " is-phone" : ""}`}
            style={!phone ? { top: cardPos?.top ?? (rect ? -9999 : "30%"), left: cardPos?.left ?? (rect ? -9999 : "50%"), transform: !rect && !cardPos ? "translateX(-50%)" : undefined } : undefined}
            role="dialog"
            aria-label={`Tour, step ${step! + 1} of ${STEPS.length}: ${cur.title}`}
            tabIndex={-1}
          >
            <p className="tour-n">
              Step {step! + 1} of {STEPS.length}
            </p>
            <h2 className="tour-t">{cur.title}</h2>
            <p className="tour-p">{cur.text(data)}</p>
            <ol className="tour-dots" aria-hidden="true">
              {STEPS.map((_, i) => (
                <li key={i} className={i === step ? "is-on" : i < step! ? "is-done" : ""} />
              ))}
            </ol>
            <div className="tour-act">
              {cur.final ? (
                <>
                  <button type="button" className="tour-b tour-b-fill" onClick={close}>
                    Check a paper
                  </button>
                  <button
                    type="button"
                    className="tour-b tour-b-fill"
                    onClick={() => {
                      close();
                      window.dispatchEvent(new CustomEvent("cf:panel", { detail: "mcp" }));
                    }}
                  >
                    Connect MCP
                  </button>
                </>
              ) : (
                <button type="button" className="tour-b tour-b-fill" onClick={next}>
                  Next
                </button>
              )}
              <button type="button" className="tour-b" onClick={back} disabled={step === 0}>
                Back
              </button>
              <button type="button" className="tour-b tour-skip" onClick={close}>
                {cur.final ? "Close" : "Skip tour"}
              </button>
            </div>
            <p className="tour-k" aria-hidden="true">
              Arrow keys to move, Esc to leave. Every number is computed from the data.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
