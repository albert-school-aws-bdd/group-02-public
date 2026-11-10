"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { matches, type Filters, type Paper } from "@/lib/explore";
import { loadPapers } from "@/lib/papers-cache";
import { patchOf, WHY_SEL, type Patch } from "@/lib/why";
import { Evidence } from "./explore/ui";
import { useT } from "@/lib/i18n/react";
import { getLocaleTag } from "@/lib/i18n/locale";

type Shown = { patch: Patch; title: string; rect: DOMRect; touch: boolean; key: number };

const merge = (c: Filters, patch: Patch): Filters => ({ ...c, ...patch, x: { ...c.x, ...(patch.x || {}) } });
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Pick up to n papers whose evidence sentence is a readable sentence, spread over the matches and stable for the same key. */
function sample(list: Paper[], seed: string, n: number): Paper[] {
  const good = list.filter((p) => p.s.length >= 50 && p.s.length <= 280);
  const src = good.length >= Math.min(n, list.length) ? good : list;
  if (src.length <= n) return src;
  let h = hash(seed) || 1;
  const rnd = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
  const a = src.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/**
 * One hover card for a whole screen (or the hub): hover, keyboard focus or long press on any chart element
 * shows 2 real evidence sentences of the papers behind that number (rotating every 3 s) and "See all N papers".
 */
export default function WhyLayer({ scope, base, all, href }: { scope: string; base: Filters; all?: Paper[] | null; href: (patch: Patch) => string }) {
  const t = useT();
  const [papers, setPapers] = useState<Paper[] | null>(all || null);
  useEffect(() => {
    if (all) setPapers(all);
  }, [all]);
  const [shown, setShown] = useState<Shown | null>(null);
  const [tick, setTick] = useState(0);
  const [reduced, setReduced] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const timers = useRef<{ show?: number; hide?: number; press?: number }>({});
  const over = useRef(false);
  const suppress = useRef(0);
  const counter = useRef(0);
  const cur = useRef<Element | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const clear = () => {
      window.clearTimeout(timers.current.show);
      window.clearTimeout(timers.current.hide);
      window.clearTimeout(timers.current.press);
    };
    const target = (e: Event) => {
      const t = e.target as Element | null;
      const el = t && t.closest ? t.closest(WHY_SEL) : null;
      return el && el.closest(scope) ? el : null;
    };
    const open = (el: Element, touch: boolean) => {
      const patch = patchOf(el);
      if (!patch) return;
      if (!papers) loadPapers().then(setPapers).catch(() => undefined);
      cur.current = el;
      const title = (el.getAttribute("data-tip") || el.getAttribute("aria-label") || "").replace(/\s*Click to list them\.?/g, "").replace(/\s*Show them in the explorer\.?$/, "");
      setTick(0);
      setShown({ patch, title, rect: el.getBoundingClientRect(), touch, key: ++counter.current });
    };
    const hideSoon = (ms = 160) => {
      window.clearTimeout(timers.current.hide);
      timers.current.hide = window.setTimeout(() => {
        if (!over.current) {
          cur.current = null;
          setShown(null);
        }
      }, ms);
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = target(e);
      if (!el) return;
      window.clearTimeout(timers.current.hide);
      if (el === cur.current) return;
      window.clearTimeout(timers.current.show);
      timers.current.show = window.setTimeout(() => open(el, false), cur.current ? 60 : 240);
    };
    const onOut = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = target(e);
      if (!el) return;
      const to = e.relatedTarget as Element | null;
      if (to && el.contains(to)) return;
      window.clearTimeout(timers.current.show);
      hideSoon();
    };
    const onFocus = (e: FocusEvent) => {
      const el = target(e);
      if (!el || !(el as HTMLElement).matches?.(":focus-visible")) return;
      clear();
      open(el, false);
    };
    const onBlur = (e: FocusEvent) => {
      if (target(e)) hideSoon(60);
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      const el = target(e);
      if (!el) {
        if (!(e.target as Element | null)?.closest?.(".why")) {
          cur.current = null;
          setShown(null);
        }
        return;
      }
      window.clearTimeout(timers.current.press);
      timers.current.press = window.setTimeout(() => {
        suppress.current = Date.now() + 1500;
        open(el, true);
      }, 450);
    };
    const cancelPress = () => window.clearTimeout(timers.current.press);
    const onClickCapture = (e: MouseEvent) => {
      if (Date.now() < suppress.current && target(e)) {
        e.preventDefault();
        e.stopPropagation();
        suppress.current = 0;
      }
    };
    const onCtx = (e: Event) => {
      if (Date.now() < suppress.current && target(e)) e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        cur.current = null;
        setShown(null);
      }
    };
    const onScroll = () => {
      if (!over.current) setShown((s) => (s && !s.touch ? null : s));
    };
    // the guided tour opens or closes the card on a given element
    const onTourOpen = (e: Event) => {
      const el = (e as CustomEvent<Element | null>).detail;
      if (el) open(el, false);
    };
    const onTourClose = () => {
      cur.current = null;
      setShown(null);
    };
    window.addEventListener("cf:why", onTourOpen);
    window.addEventListener("cf:why-close", onTourClose);
    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerout", onOut);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerup", cancelPress);
    document.addEventListener("pointercancel", cancelPress);
    document.addEventListener("pointermove", (e) => e.pointerType === "touch" && cancelPress(), { passive: true });
    document.addEventListener("click", onClickCapture, true);
    document.addEventListener("contextmenu", onCtx);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clear();
      window.removeEventListener("cf:why", onTourOpen);
      window.removeEventListener("cf:why-close", onTourClose);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", cancelPress);
      document.removeEventListener("pointercancel", cancelPress);
      document.removeEventListener("click", onClickCapture, true);
      document.removeEventListener("contextmenu", onCtx);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, [scope, papers]);

  const match = useMemo(() => {
    if (!shown || !papers) return null;
    const list = papers.filter((p) => matches(p, merge(base, shown.patch)));
    const pool = sample(list, JSON.stringify(shown.patch), 8);
    return { n: list.length, pool, href: href(shown.patch) };
  }, [shown, papers, base, href]);

  useEffect(() => {
    if (!shown || reduced || !match || match.pool.length <= 2) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 3000);
    return () => window.clearInterval(id);
  }, [shown, reduced, match]);

  // keep the card inside the window, under the element (or above when there is no room)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    if (!shown) {
      setPos(null);
      return;
    }
    const c = card.current;
    const w = c ? c.offsetWidth : 360;
    const h = c ? c.offsetHeight : 240;
    const r = shown.rect;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    let top = r.bottom + 10;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 10);
    setPos({ left, top });
  }, [shown, match, tick]);

  if (!shown) return null;
  const pool = match?.pool || [];
  const per = Math.min(2, pool.length);
  const start = pool.length ? (tick * per) % pool.length : 0;
  const view = per ? Array.from({ length: per }, (_, i) => pool[(start + i) % pool.length]) : [];
  return (
    <div
      ref={card}
      className="why"
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}
      role="tooltip"
      onPointerEnter={() => {
        over.current = true;
        window.clearTimeout(timers.current.hide);
      }}
      onPointerLeave={() => {
        over.current = false;
        timers.current.hide = window.setTimeout(() => {
          cur.current = null;
          setShown(null);
        }, 160);
      }}
    >
      <p className="why-h">{shown.title}</p>
      {!match ? <p className="why-n">{t("Loading the papers…")}</p> : null}
      {match && !view.length ? <p className="why-n">{t("No paper behind this number.")}</p> : null}
      {match ? (
        <ul className="why-l" aria-label={t("Evidence sentences of papers behind this number")}>
          {view.map((p) => (
            <li key={`${tick}-${p.id}`} className="why-i">
              <p className="why-s">
                <Evidence p={p} />
              </p>
              <p className="why-t">
                {p.t} <span>{p.y}</span>
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      {match && match.n > 0 ? (
        <p className="why-f">
          <Link className="why-a" href={match.href} onClick={() => setShown(null)}>
            {match.n === 1 ? t("See the paper") : t("See all {n} papers", { n: match.n.toLocaleString(getLocaleTag()) })}
          </Link>
          {pool.length > 2 && !reduced ? <span className="why-r" aria-hidden="true">{t("Samples change every 3 s")}</span> : null}
          {shown.touch ? (
            <button type="button" className="why-x" onClick={() => setShown(null)}>
              {t("Close")}
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
