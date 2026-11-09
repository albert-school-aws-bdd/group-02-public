"use client";

import Link from "next/link";
import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useScreen } from "./Shell";
import { Block, HBars, Section } from "../explore/ui";
import { YearBars, yearSeries } from "../explore/Story3";
import { DIMS, defaultSides, isDim, sideFilters, sideLabel, sidePatch, statsOf, takeCompare, type Dim, type SideStats } from "@/lib/compare";
import { countBy, fmt, matches, plural, toParams, years, type Paper } from "@/lib/explore";

const CAT_ROWS: { key: "U" | "D" | "C"; label: string }[] = [
  { key: "U", label: "Used AWS" },
  { key: "D", label: "Used AWS open data" },
  { key: "C", label: "Received AWS credits" },
];

export function CompareScreen() {
  const s = useScreen();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const { papers, f, y0, y1, ctx, opts, dataYear, mon } = s;
  const by: Dim = isDim(sp.get("by")) ? (sp.get("by") as Dim) : "fl";

  // the shared filters: whatever is in the link, except the thing we compare
  const base = useMemo(() => {
    const b = { ...f, x: { ...f.x } };
    if (by === "fl") b.fld = "";
    if (by === "c") b.cty = "";
    if (by === "s") b.svc = "";
    if (by === "y") {
      b.y0 = y0;
      b.y1 = y1;
    }
    return b;
  }, [f, by, y0, y1]);

  const basePapers = useMemo(() => (papers ? papers.filter((p) => matches(p, base)) : []), [papers, base]);
  const dflt = useMemo(() => (papers ? defaultSides(basePapers, by, y0, y1) : (["", ""] as [string, string])), [papers, basePapers, by, y0, y1]);
  const a = sp.get("a") || dflt[0];
  const b = sp.get("b") || dflt[1];

  const url = useCallback(
    (next: { by?: Dim; a?: string; b?: string }) => {
      const nb = next.by ?? by;
      const q = toParams(nb === by ? base : { ...base, fld: nb === "fl" ? "" : base.fld, cty: nb === "c" ? "" : base.cty, svc: nb === "s" ? "" : base.svc }, y0, y1);
      q.set("by", nb);
      const na = next.by && next.by !== by ? "" : next.a ?? a;
      const nbv = next.by && next.by !== by ? "" : next.b ?? b;
      if (na) q.set("a", na);
      if (nbv) q.set("b", nbv);
      return `${pathname}?${q.toString()}`;
    },
    [by, base, a, b, pathname, y0, y1],
  );
  const go = (next: { by?: Dim; a?: string; b?: string }) => router.replace(url(next), { scroll: false });

  if (!papers) return <p className="empty">{s.failed ? "The papers could not be loaded. Reload the page to try again." : "Loading the papers…"}</p>;

  const options: string[] = by === "fl" ? opts.fields : by === "c" ? opts.countries : by === "s" ? opts.services : [];
  const labelOf = (v: string) => sideLabel(by, v, dataYear, mon);
  const fa = papers.filter((p) => matches(p, sideFilters(base, by, a)));
  const fb = papers.filter((p) => matches(p, sideFilters(base, by, b)));
  const A = statsOf(labelOf(a), fa);
  const B = statsOf(labelOf(b), fb);
  const sameSide = a === b;

  return (
    <div className="cmp">
      <p className="cmp-lede">Put two of the same kind side by side: the same charts, the same scales, each number with the papers it comes from. Click any bar to list the papers behind it.</p>
      <div className="cmp-kind" role="group" aria-label="What to compare">
        {DIMS.map((d) => (
          <button key={d.key} type="button" aria-pressed={by === d.key} onClick={() => go({ by: d.key })}>
            {d.label}
          </button>
        ))}
      </div>
      <div className="cmp-pick">
        {(["a", "b"] as const).map((side) => {
          const v = side === "a" ? a : b;
          return by === "y" ? (
            <YearPick key={side} side={side} value={v} y0={y0} y1={y1} onChange={(nv) => go({ [side]: nv })} />
          ) : (
            <label key={side} className="cmp-sel">
              <span>{side === "a" ? "First" : "Second"} {DIMS.find((d) => d.key === by)!.noun}</span>
              <select value={v} onChange={(e) => go({ [side]: e.target.value })}>
                {(options.includes(v) || !v ? options : [v, ...options]).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
      {sameSide ? <p className="empty">Pick two different {DIMS.find((d) => d.key === by)!.noun === "country" ? "countries" : DIMS.find((d) => d.key === by)!.noun + "s"} to compare.</p> : null}
      <Section id="compare" takeaway={takeCompare(A, B, fa, fb)}>
        <Panels by={by} a={a} b={b} fa={fa} fb={fb} A={A} B={B} ctx={ctx} dataYear={dataYear} />
      </Section>
    </div>
  );
}

function YearPick({ side, value, y0, y1, onChange }: { side: "a" | "b"; value: string; y0: number; y1: number; onChange: (v: string) => void }) {
  const m = /^(\d{4})-(\d{4})$/.exec(value) || [null, String(y0), String(y1)];
  const from = +m[1]!;
  const to = +m[2]!;
  const ys = years(y0, y1);
  return (
    <div className="cmp-sel cmp-years">
      <span>{side === "a" ? "First" : "Second"} year range</span>
      <span className="cmp-yrs">
        <select aria-label={`${side === "a" ? "First" : "Second"} range, from`} value={from} onChange={(e) => onChange(`${+e.target.value}-${Math.max(+e.target.value, to)}`)}>
          {ys.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <span aria-hidden="true">to</span>
        <select aria-label={`${side === "a" ? "First" : "Second"} range, to`} value={to} onChange={(e) => onChange(`${Math.min(from, +e.target.value)}-${+e.target.value}`)}>
          {ys.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </span>
    </div>
  );
}

function Panels({ by, a, b, fa, fb, A, B, ctx, dataYear }: { by: Dim; a: string; b: string; fa: Paper[]; fb: Paper[]; A: SideStats; B: SideStats; ctx: ReturnType<typeof useScreen>["ctx"]; dataYear: number }) {
  const { pick } = ctx;
  // shared scales: counts per year use the largest bar of both sides, lists use the largest share of both
  const rowsFor = (fp: Paper[], v: string) => {
    const m = /^(\d{4})-(\d{4})$/.exec(v);
    return by === "y" && m ? yearSeries(fp, () => true, +m[1], +m[2]) : yearSeries(fp, () => true, ctx.f.y0, ctx.f.y1);
  };
  const ra = rowsFor(fa, a);
  const rb = rowsFor(fb, b);
  const yMax = Math.max(1, ...ra.map((r) => r.n), ...rb.map((r) => r.n));
  const svcRows = (S: SideStats) => S.svc.slice(0, 6);
  const shareMax = Math.max(0.0001, ...[A, B].flatMap((S) => svcRows(S).map((r) => r.n / Math.max(1, S.n))));
  const sec = by === "c" ? "fld" : "cty";
  const secOf = (fp: Paper[]) => (sec === "fld" ? countBy(fp.filter((p) => p.fld), (p) => p.fld).slice(0, 6) : countBy(fp.filter((p) => p.cty.length), (p) => p.cty).slice(0, 6));
  const secDen = (fp: Paper[]) => fp.filter((p) => (sec === "fld" ? p.fld : p.cty.length)).length;
  const secShareMax = Math.max(0.0001, ...[fa, fb].flatMap((fp) => secOf(fp).map((r) => r.n / Math.max(1, secDen(fp)))));

  const side = (S: SideStats, v: string, fp: Paper[], rows: ReturnType<typeof yearSeries>, sc: { key: string; n: number }[], den: number, tag: "A" | "B") => {
    const patch = sidePatch(by, v);
    const p2 = (extra: Parameters<typeof pick>[0]) => pick({ ...patch, ...extra, x: { ...(patch as { x?: Record<string, string> }).x, ...(extra.x || {}) } });
    return (
      <div className="cmp-side" key={tag}>
        <header className="cmp-h">
          <h2 className="cmp-t">{S.label}</h2>
          <p className="cmp-n">
            <b>{fmt(S.n)}</b> confirmed {S.n === 1 ? "paper" : "papers"}
            {by === "y" && v.split("-")[1] && +v.split("-")[1] >= dataYear ? <span> (the last year is partial)</span> : null}
          </p>
          <Link className="cmp-all" href={hrefFor(ctx, patch)}>
            See all {fmt(S.n)} papers
          </Link>
        </header>
        <Block title="Papers per year" note={`${fmt(S.n)} confirmed papers. Same scale on both sides.`} dl>
          <YearBars rows={rows} ctx={ctx} max={yMax} what={`are ${S.label}`} name={S.label} onBar={(y) => p2({ y0: y, y1: y })} />
        </Block>
        <Block title="What they did with AWS" note={`Share of the ${fmt(S.n)} papers of ${S.label}. One paper can be in several rows.`} dl>
          <HBars
            max={S.n}
            rows={CAT_ROWS.map((c) => ({ key: c.key, label: c.label, n: c.key === "U" ? S.used : c.key === "D" ? S.od : S.cr }))}
            total={S.n}
            onPick={(k) => p2({ cat: k as "U" | "D" | "C" })}
          />
        </Block>
        <Block title="Top services" note={`Share of the ${fmt(S.n)} papers of ${S.label}. Same scale on both sides.`} dl>
          {sc.length ? <HBars max={shareMax * S.n} rows={sc.map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={S.n} onPick={(k) => p2({ svc: k })} /> : <p className="empty">No service named.</p>}
        </Block>
        <Block title={sec === "fld" ? "Top fields" : "Top countries of the first author"} note={`Share of the ${plural(den, "paper")} with ${sec === "fld" ? "a field" : "a country"}. Same scale on both sides.`} dl>
          {secOf(fp).length ? (
            <HBars max={secShareMax * den} rows={secOf(fp).map((r) => ({ key: r.key, label: r.key, n: r.n }))} total={den} onPick={(k) => p2(sec === "fld" ? { fld: k } : { cty: k })} />
          ) : (
            <p className="empty">Nothing recorded.</p>
          )}
        </Block>
      </div>
    );
  };
  return (
    <div className="cmp-grid">
      {side(A, a, fa, ra, svcRows(A), secDen(fa), "A")}
      {side(B, b, fb, rb, svcRows(B), secDen(fb), "B")}
    </div>
  );
}

function hrefFor(ctx: ReturnType<typeof useScreen>["ctx"], patch: Partial<Omit<import("@/lib/explore").Filters, "x">>) {
  const f = { ...ctx.f, ...patch };
  const qs = toParams(f, ctx.y0, ctx.y1).toString();
  return `/papers${qs ? `?${qs}` : ""}`;
}

