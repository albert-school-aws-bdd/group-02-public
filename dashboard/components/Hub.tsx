import Link from "next/link";
import Provisional from "./Provisional";
import HubWhy from "./HubWhy";
import HubTile from "./HubTile";
import { Multi } from "@/lib/i18n/react";
import { tFor, type Lang, type T } from "@/lib/i18n";

const LANG_LIST: Lang[] = ["en", "fr", "es", "it"];
/** A text in the four languages, picked on the client (this page is built on the server). */
const M = (fn: (t: T) => string) => <Multi v={Object.fromEntries(LANG_LIST.map((l) => [l, fn(tFor(l))])) as Record<Lang, string>} />;
import { DOT_PLACES } from "@/lib/explore";
import { W as MW, geo, atlasNames, atlasOf, greyScale } from "@/lib/worldgeo";
import { countBy, fmt, monthShort, pct, type Funnel, type Meta, type Paper } from "@/lib/explore";
import { pairCounts, pairKey, stackSvc, takeAwsCredits, takeOpenData, takeStack, takeCountries, takeCredits, takeFields, takeGrowth, takeMethod, takeServices, takeUsage, yearRows } from "@/lib/takeaways";

const W = 200;
const H = 64;
const ink = (o = 1) => `rgba(255,255,255,${o})`;

function Svg({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <svg className="pv" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMinYMax meet" aria-hidden="true" focusable="false" data-pv={id}>
      {children}
    </svg>
  );
}

function GrowthPv({ rows, dataYear }: { rows: { y: number; n: number }[]; dataYear: number }) {
  const m = Math.max(1, ...rows.map((r) => r.n));
  const bw = W / rows.length;
  return (
    <Svg>
      <defs>
        <pattern id="pv-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill="#000" />
          <rect width="1.6" height="4" fill="#fff" />
        </pattern>
      </defs>
      {rows.map((r, i) => {
        const h = (r.n / m) * (H - 4);
        return <rect key={r.y} x={i * bw + 2} y={H - h} width={bw - 4} height={h} fill={r.y === dataYear ? "url(#pv-hatch)" : "#fff"} stroke={r.y === dataYear ? "#fff" : "none"} strokeWidth="0.8" />;
      })}
    </Svg>
  );
}

function RankPv({ vals, horizontal }: { vals: number[]; horizontal?: boolean }) {
  const m = Math.max(1, ...vals);
  if (horizontal) {
    const bh = H / vals.length;
    return (
      <Svg>
        {vals.map((v, i) => (
          <rect key={i} x="0" y={i * bh + 2} width={(v / m) * W} height={bh - 4} fill="#fff" opacity={1 - i * 0.12} />
        ))}
      </Svg>
    );
  }
  const bw = W / vals.length;
  return (
    <Svg>
      {vals.map((v, i) => (
        <rect key={i} x={i * bw + 2} y={H - (v / m) * (H - 2)} width={bw - 4} height={(v / m) * (H - 2)} fill="#fff" opacity={1 - i * 0.07} />
      ))}
    </Svg>
  );
}

function HeatPv({ grid }: { grid: number[][] }) {
  const rows = grid.length;
  const cols = grid[0]?.length || 1;
  const cw = W / cols;
  const ch = H / rows;
  return (
    <Svg>
      {grid.map((r, ri) =>
        r.map((v, ci) => {
          const L = v <= 0 ? 0 : Math.round(60 + Math.sqrt(v) * 195);
          return <rect key={`${ri}-${ci}`} x={ci * cw + 1} y={ri * ch + 1} width={cw - 2} height={ch - 2} fill={v <= 0 ? "#0b0b0b" : `rgb(${L},${L},${L})`} />;
        }),
      )}
    </Svg>
  );
}

function StackPv({ vals }: { vals: number[] }) {
  const t = vals.reduce((a, b) => a + b, 0) || 1;
  let x = 0;
  return (
    <Svg>
      {vals.map((v, i) => {
        const w = (v / t) * W;
        const r = <rect key={i} x={x} y={H - 26} width={Math.max(0, w - 2)} height="26" fill="#fff" opacity={1 - i * 0.2} />;
        x += w;
        return r;
      })}
      {vals.map((v, i) => (
        <rect key={`l${i}`} x={0} y={i * 8} width={(v / vals[0]) * 120} height="4" fill="#fff" opacity={0.45 - i * 0.06} />
      ))}
    </Svg>
  );
}

function LinePv({ vals, dataIdx }: { vals: number[]; dataIdx: number }) {
  const m = Math.max(0.0001, ...vals);
  const pts = vals.map((v, i) => [(i + 0.5) * (W / vals.length), H - 4 - (v / m) * (H - 10)] as const);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return (
    <Svg>
      <path d={d} fill="none" stroke="#fff" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      {pts.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r="2.4" fill={i === dataIdx ? "#000" : "#fff"} stroke="#fff" strokeWidth="1" />
      ))}
    </Svg>
  );
}

function FunnelPv({ vals }: { vals: number[] }) {
  const mx = Math.log10(Math.max(10, vals[0]));
  const bh = H / vals.length;
  return (
    <Svg>
      {vals.map((v, i) => (
        <rect key={i} x="0" y={i * bh + 2} width={Math.max(3, (Math.log10(Math.max(1, v)) / mx) * W)} height={bh - 4} fill="#fff" opacity={1 - i * 0.14} />
      ))}
    </Svg>
  );
}

/** Mini world map: same projection and grey scale as /countries, cropped to the inhabited latitudes. */
function MapPv({ counts }: { counts: { key: string; n: number }[] }) {
  const byAtlas = new Map(counts.map((c) => [atlasOf(c.key), c.n]));
  const grey = greyScale(Math.max(1, ...counts.map((c) => c.n)));
  const dots = counts.filter((c) => !atlasNames.has(atlasOf(c.key)) && DOT_PLACES[c.key]).map((c) => ({ ...c, xy: geo.project(DOT_PLACES[c.key]) })).filter((d) => d.xy);
  return (
    <svg className="pv pv-map" viewBox={`0 28 ${MW} 410`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      {geo.countries.map((c) => {
        const n = byAtlas.get(c.name);
        return <path key={c.name} d={c.d} fill={n ? grey(n) : "#0b0b0b"} stroke={n ? "#000" : "rgba(255,255,255,0.3)"} strokeWidth={n ? 0.6 : 0.5} vectorEffect="non-scaling-stroke" />;
      })}
      {dots.map((d) => (
        <circle key={d.key} cx={d.xy![0]} cy={d.xy![1]} r="6" fill={grey(d.n)} />
      ))}
    </svg>
  );
}

export default function Hub({ papers, funnel, meta, y0, y1 }: { papers: Paper[]; funnel: Funnel[]; meta: Meta; y0: number; y1: number }) {
  const dataYear = Number(meta.data_to.slice(0, 4)) || y1;
  const mon = monthShort(meta.data_to);
  const yrs = yearRows(papers, y0, y1);
  const svc = countBy(papers, (p) => p.svcS);
  const ctys = countBy(papers, (p) => p.cty);
  const withC = papers.filter((p) => p.cty.length).length;
  const flds = countBy(papers, (p) => p.fld).slice(0, 5);
  const uses = countBy(papers, (p) => p.use).slice(0, 5);
  const T = meta.totals;
  const crYears = yrs.map((r) => ({ y: r.y, n: papers.filter((p) => p.y === r.y && p.cat.includes("C")).length }));
  const odSets = countBy(papers.filter((p) => p.cat.includes("D")), (p) => p.od.map((d) => d.slug)).slice(0, 9);
  const stackTop = countBy(papers, stackSvc).slice(0, 6).map((c) => c.key);
  const stackPairs = pairCounts(papers, new Set(stackTop));
  const stackMax = Math.max(1, ...stackTop.flatMap((a) => stackTop.filter((b) => b !== a).map((b) => stackPairs.get(pairKey(a, b)) || 0)));
  const stackGrid = stackTop.map((a) => stackTop.map((b) => (a === b ? 0 : (stackPairs.get(pairKey(a, b)) || 0) / stackMax)));

  const heat = flds.map((f) => {
    const row = yrs.map((r) => papers.filter((p) => p.fld === f.key && p.y === r.y).length);
    const mx = Math.max(1, ...row);
    return row.map((v) => v / mx);
  });
  const credShare = yrs.map((r) => {
    const t = papers.filter((p) => p.y === r.y).length;
    return t ? papers.filter((p) => p.y === r.y && p.cat.includes("C")).length / t : 0;
  });

  const tiles = [
    { n: fmt(T.confirmed), lk: "papers confirmed", sk: "used AWS, used its open data or got its credits", why: {}, tv: { name: "", n: fmt(T.confirmed) } },
    { n: fmt(T.text_read), lk: "full texts read", sk: "of {n} candidates", sv: { n: fmt(T.candidates) } },
    { n: svc[0]?.key || "-", lk: "most named service", sk: "in {p}% of confirmed papers", sv: { p: svc[0] ? pct(svc[0].n, papers.length) : 0 }, mono: true, why: svc[0] ? { svc: svc[0].key } : undefined, tv: { name: svc[0]?.key || "", n: fmt(svc[0]?.n || 0) } },
    { n: ctys[0]?.key || "-", lk: "top country of the first author", sk: "{p}% of papers with a country", sv: { p: ctys[0] ? pct(ctys[0].n, withC) : 0 }, mono: true, why: ctys[0] ? { cty: ctys[0].key } : undefined, tv: { name: ctys[0]?.key || "", n: fmt(ctys[0]?.n || 0) } },
  ] as const;

  const cards = [
    { href: "/growth", t: M((t) => t("Growth")), take: M((t) => takeGrowth(papers, y0, y1, dataYear, mon, t)), pv: <GrowthPv rows={yrs} dataYear={dataYear} /> },
    { href: "/services", t: M((t) => t("Services")), take: M((t) => takeServices(papers, t)), pv: <RankPv vals={svc.slice(0, 9).map((s) => s.n)} /> },
    { href: "/stack", t: M((t) => t("Services used together")), take: M((t) => takeStack(papers, t)), pv: <HeatPv grid={stackGrid} /> },
    { href: "/fields", t: M((t) => t("Fields")), take: M((t) => takeFields(papers, t)), pv: <HeatPv grid={heat} /> },
    { href: "/countries", t: M((t) => t("Countries and institutions")), take: M((t) => takeCountries(papers, t)), pv: <MapPv counts={ctys} />, map: true },
    { href: "/usage", t: M((t) => t("What AWS is used for")), take: M((t) => takeUsage(papers, t)), pv: <StackPv vals={uses.map((s) => s.n)} /> },
    { href: "/credits", t: M((t) => t("AWS credits")), take: M((t) => takeAwsCredits(papers, t)), pv: <GrowthPv rows={crYears} dataYear={dataYear} /> },
    { href: "/open-data", t: M((t) => t("AWS open data")), take: M((t) => takeOpenData(papers, t)), pv: <RankPv vals={odSets.map((s) => s.n)} horizontal /> },
    { href: "/funding", t: M((t) => t("Credits and funding")), take: M((t) => takeCredits(papers, t)), pv: <LinePv vals={credShare} dataIdx={yrs.findIndex((r) => r.y === dataYear)} /> },
    { href: "/method", t: M((t) => t("Method and coverage")), take: M((t) => takeMethod(funnel, t)), pv: <FunnelPv vals={[T.candidates, T.text_read, T.aws_in_body, T.ai_read, T.confirmed]} /> },
  ];

  return (
    <section id="hub" className="hub" aria-labelledby="hub-t">
      <div className="col">
        <h2 id="hub-t" className="hub-t">
          {M((t) => t("Pick a question"))}
        </h2>
        <p className="hub-sub">{M((t) => t("Each section answers one question with one chart and the papers behind it."))}</p>
        <Provisional meta={meta} />
        <dl className="tiles">
          {tiles.map((x) => (
            <HubTile key={x.lk} {...x} />
          ))}
        </dl>
        <ul className="cards">
          {cards.map((c) => (
            <li key={c.href} className="card-li">
              <Link className="card" href={c.href}>
                <h3 className="card-t">{c.t}</h3>
                <p className="card-take">{c.take}</p>
                <span className={`card-pv${"map" in c && c.map ? " card-pv-map" : ""}`}>{c.pv}</span>
              </Link>
            </li>
          ))}
          <li className="card-li">
            <Link className="card card-check" href="/check">
              <h3 className="card-t">{M((t) => t("Check a paper"))}</h3>
              <p className="card-take">{M((t) => t("Paste a DOI or drop a PDF: is the paper in our data, and where does it name AWS? The file never leaves your computer."))}</p>
              <span className="card-pv card-lines" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </Link>
          </li>
          <li className="card-li">
            <Link className="card card-check" href="/compare">
              <h3 className="card-t">{M((t) => t("Compare"))}</h3>
              <p className="card-take">{M((t) => t("Two fields, two countries, two services or two periods side by side, with the same charts and the same scales."))}</p>
              <span className="card-pv card-lines" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </Link>
          </li>
          <li className="card-li card-wide">
            <Link className="card card-papers" href="/papers">
              <h3 className="card-t">{M((t) => t("Browse all papers"))}</h3>
              <p className="card-take">{M((t) => t("{n} confirmed papers. Search them, filter them, and open the sentence that proves each one, with the link and the date it was read.", { n: fmt(papers.length) }))}</p>
              <span className="card-pv card-lines" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </Link>
          </li>
        </ul>
      </div>
      <HubWhy y0={y0} y1={y1} />
    </section>
  );
}
