import type { BgPage } from "@/lib/data";

const ROWS = 4;
const TERM = /(Amazon Web Services|AWS|Amazon [A-Z][\w-]+|EC2|S3|SageMaker|Lambda|Bedrock)/;

// Deterministic per-page variety (same on server and client: no hydration mismatch).
function rnd(seed: number) {
  let x = seed * 9301 + 49297;
  return () => ((x = (x * 9301 + 49297) % 233280) / 233280);
}

function Evidence({ s }: { s: string }) {
  const parts = s.split(TERM);
  return (
    <p className="pdf-ev">
      {parts.map((x, i) => (i % 2 === 1 ? <mark key={i}>{x}</mark> : x))}
    </p>
  );
}

function Text({ lines, cols = 2 }: { lines: number; cols?: number }) {
  return (
    <div className="pdf-cols" style={{ height: `${lines * 3.5}px` }}>
      {Array.from({ length: cols }, (_, i) => <i key={i} />)}
    </div>
  );
}

function Figure({ kind, r }: { kind: number; r: () => number }) {
  if (kind === 0) {
    // bar chart, random heights and bar count
    const n = 3 + Math.floor(r() * 6);
    return (
      <div className="pdf-fig">
        {Array.from({ length: n }, (_, i) => <span key={i} style={{ height: `${20 + r() * 80}%` }} />)}
      </div>
    );
  }
  if (kind === 1) {
    // line chart
    const pts = Array.from({ length: 9 }, (_, i) => `${i * 12.5},${36 - (6 + r() * 26)}`).join(" ");
    return (
      <svg className="pdf-fig pdf-svg" viewBox="0 0 100 40" preserveAspectRatio="none">
        <polyline points={pts} fill="none" stroke="#333" strokeWidth="1.4" />
        <polyline points={pts.split(" ").map((p) => p.replace(/,(.*)/, (_, y) => `,${Math.min(38, +y + 6 + r() * 4)}`)).join(" ")}
          fill="none" stroke="#888" strokeWidth="1" strokeDasharray="3 2" />
      </svg>
    );
  }
  if (kind === 2) {
    // table
    const rows = 4 + Math.floor(r() * 4);
    return (
      <div className="pdf-table">
        {Array.from({ length: rows * 4 }, (_, i) => <span key={i} style={{ width: `${40 + r() * 55}%` }} />)}
      </div>
    );
  }
  if (kind === 3) {
    // image / diagram: boxes and arrows
    return (
      <div className="pdf-diagram">
        {Array.from({ length: 3 + Math.floor(r() * 3) }, (_, i) => <span key={i} />)}
      </div>
    );
  }
  // scatter plot
  return (
    <svg className="pdf-fig pdf-svg" viewBox="0 0 100 40" preserveAspectRatio="none">
      {Array.from({ length: 22 }, (_, i) => (
        <circle key={i} cx={4 + r() * 92} cy={4 + r() * 32} r="1.6" fill="#444" />
      ))}
    </svg>
  );
}

function Page({ p, seed }: { p: BgPage; seed: number }) {
  const r = rnd(seed);
  const layout = seed % 5;
  const fig = <Figure kind={(seed * 7) % 5} r={r} />;
  return (
    <div className={`pdf pdf-l${layout}`}>
      <b className="pdf-t">{p.t}</b>
      <span className="pdf-a">{p.au}</span>
      {layout === 0 && (<><Text lines={9} /><>{fig}</><Text lines={5} /><Evidence s={p.s} /></>)}
      {layout === 1 && (<><div className="pdf-abs"><Text lines={5} cols={1} /></div><Evidence s={p.s} /><Text lines={6} />{fig}</>)}
      {layout === 2 && (<>{fig}<span className="pdf-cap" /><Text lines={8} /><Evidence s={p.s} /><Text lines={3} /></>)}
      {layout === 3 && (<><Text lines={4} cols={1} /><span className="pdf-eq" /><span className="pdf-eq short" /><Text lines={5} /><Evidence s={p.s} />{fig}</>)}
      {layout === 4 && (<><Evidence s={p.s} /><Text lines={7} />{fig}<span className="pdf-cap" /><Text lines={4} /></>)}
    </div>
  );
}

export default function PaperBackground({ pages }: { pages: BgPage[] }) {
  const per = Math.ceil(pages.length / ROWS);
  const rows = Array.from({ length: ROWS }, (_, r) => pages.slice(r * per, (r + 1) * per));
  return (
    <div className="bg" aria-hidden="true">
      {rows.map((row, r) => {
        const dur = 190 + ((r * 37) % 5) * 34; // seconds: rows differ
        const delay = -((r * 53) % 100);
        return (
          <div className="bg-row" key={r}>
            <div className="bg-track" style={{ animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
              {[0, 1].map((copy) => (
                <div className="bg-set" key={copy}>
                  {row.map((p, i) => <Page key={i} p={p} seed={r * 1000 + i + 1} />)}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
