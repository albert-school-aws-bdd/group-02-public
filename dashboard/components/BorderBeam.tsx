"use client";

import { useEffect, useRef, useState } from "react";

// A short white light segment travelling clockwise around a rectangle.
// Each side has its own ease: slow at the corners, fast in the middle.
const SEG = 120; // px, bright core
const TAIL = 44;

function ease(t: number) {
  const s = t * t * (3 - 2 * t); // smoothstep
  return 0.35 * t + 0.65 * s; // never fully stops at corners
}

export default function BorderBeam({ active, animate }: { active: boolean; animate: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const tail = useRef<SVGPathElement>(null);
  const core = useRef<SVGPathElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;
  const a = Math.max(w - 1, 0);
  const b = Math.max(h - 1, 0);
  const P = 2 * (a + b);

  useEffect(() => {
    if (!animate || !active || P <= 0) return;
    const sides = [a, b, a, b];
    const durs = sides.map((l) => 800 + 2400 * Math.pow(l / 1040, 0.6)); // one lap ≈ 8 s
    const total = durs.reduce((x, y) => x + y, 0);
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      let t = (now - t0) % total;
      let head = 0;
      for (let i = 0; i < 4; i++) {
        if (t < durs[i]) {
          head += sides[i] * ease(t / durs[i]);
          break;
        }
        t -= durs[i];
        head += sides[i];
      }
      const set = (p: SVGPathElement | null, len: number) => {
        if (!p) return;
        p.style.strokeDasharray = `${len} ${P - len}`;
        p.style.strokeDashoffset = String((((len - head) % P) + P) % P);
      };
      set(core.current, SEG);
      set(tail.current, SEG + TAIL);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [animate, active, a, b, P]);

  const d = `M0.5 0.5H${a + 0.5}V${b + 0.5}H0.5Z`;
  return (
    <div className="beam" ref={wrap} aria-hidden="true">
      {w > 0 && animate && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="none">
          <path ref={tail} d={d} className="beam-tail" strokeLinejoin="miter" />
          <path ref={core} d={d} className="beam-core" strokeLinejoin="miter" />
        </svg>
      )}
    </div>
  );
}
