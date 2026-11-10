"use client";

import { useEffect, useRef } from "react";
import { WHY_SEL } from "@/lib/why";

const TEXT_SEL = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="button"]):not([type="submit"]):not([type="file"]), textarea, [contenteditable=""], [contenteditable="true"]';
const HOT_SEL = 'a[href], button:not(:disabled), [role="button"], [role="option"], [role="tab"], summary, label[for], select, input[type="checkbox"], input[type="radio"], input[type="range"], input[type="file"], [data-hot]';

/**
 * A small dot with a thin ring that follows the mouse. Only for a fine pointer and without reduced motion.
 * Transform-only, pointer-events: none, hidden when the mouse leaves the window and over text fields (native text cursor).
 */
export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mqFine: MediaQueryList;
    let mqRed: MediaQueryList;
    try {
      mqFine = window.matchMedia("(pointer: fine)");
      mqRed = window.matchMedia("(prefers-reduced-motion: reduce)");
    } catch {
      return;
    }
    const root = document.documentElement;
    let on = false;
    let raf = 0;
    let tx = -100;
    let ty = -100;
    let rx = -100;
    let ry = -100;
    let seen = false;
    let mode: "" | "hot" | "why" | "text" | "down" = "";
    let down = false;

    const paint = () => {
      raf = 0;
      const d = dot.current;
      const r = ring.current;
      if (!d || !r) return;
      rx += (tx - rx) * 0.22;
      ry += (ty - ry) * 0.22;
      d.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      r.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      if (Math.abs(tx - rx) > 0.1 || Math.abs(ty - ry) > 0.1) raf = requestAnimationFrame(paint);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const setMode = (m: typeof mode) => {
      if (m === mode) return;
      mode = m;
      const r = ring.current;
      const d = dot.current;
      if (!r || !d) return;
      r.dataset.m = m;
      d.dataset.m = m;
    };
    const show = (v: boolean) => {
      if (dot.current) dot.current.style.opacity = v ? "1" : "0";
      if (ring.current) ring.current.style.opacity = v ? "1" : "0";
    };
    const classify = (el: Element | null) => {
      if (!el) return setMode(down ? "down" : "");
      if (el.closest(TEXT_SEL)) {
        setMode("text");
        show(false);
        return;
      }
      if (seen) show(true);
      if (el.closest(WHY_SEL)) setMode("why");
      else if (el.closest(HOT_SEL)) setMode("hot");
      else setMode(down ? "down" : "");
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX;
      ty = e.clientY;
      if (!seen) {
        seen = true;
        rx = tx;
        ry = ty;
      }
      classify(e.target as Element | null);
      kick();
    };
    const onLeave = () => show(false);
    const onEnter = () => seen && mode !== "text" && show(true);
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      down = true;
      ring.current?.classList.add("is-down");
    };
    const onUp = () => {
      down = false;
      ring.current?.classList.remove("is-down");
    };
    const onOut = (e: MouseEvent) => {
      if (!e.relatedTarget) onLeave();
    };

    const enable = () => {
      if (on) return;
      on = true;
      root.classList.add("cursor-on");
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown, { passive: true });
      window.addEventListener("pointerup", onUp, { passive: true });
      window.addEventListener("blur", onLeave);
      document.addEventListener("mouseleave", onLeave);
      document.addEventListener("mouseenter", onEnter);
      document.addEventListener("mouseout", onOut);
    };
    const disable = () => {
      if (!on) return;
      on = false;
      root.classList.remove("cursor-on");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("blur", onLeave);
      document.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("mouseenter", onEnter);
      document.removeEventListener("mouseout", onOut);
      show(false);
      seen = false;
    };
    const sync = () => (mqFine.matches && !mqRed.matches ? enable() : disable());
    sync();
    mqFine.addEventListener?.("change", sync);
    mqRed.addEventListener?.("change", sync);
    return () => {
      disable();
      if (raf) cancelAnimationFrame(raf);
      mqFine.removeEventListener?.("change", sync);
      mqRed.removeEventListener?.("change", sync);
    };
  }, []);

  return (
    <div className="cur" aria-hidden="true">
      <div ref={ring} className="cur-ring" style={{ opacity: 0 }}>
        <span className="cur-in">
          <span className="cur-q">“</span>
        </span>
      </div>
      <div ref={dot} className="cur-dot" style={{ opacity: 0 }}>
        <span className="cur-in" />
      </div>
    </div>
  );
}
