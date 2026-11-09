import type { BgPage } from "@/lib/data";

const ROWS = 4;
const TERM = /(Amazon Web Services|AWS|Amazon [A-Z][\w-]+|EC2|S3|SageMaker|Lambda|Bedrock)/;

function Evidence({ s }: { s: string }) {
  const parts = s.split(TERM);
  return (
    <p className="pdf-ev">
      {parts.map((x, i) => (i % 2 === 1 ? <mark key={i}>{x}</mark> : x))}
    </p>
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
                  {row.map((p, i) => (
                    <div className="pdf" key={i}>
                      <b className="pdf-t">{p.t}</b>
                      <span className="pdf-a">{p.au}</span>
                      <div className="pdf-cols pdf-cols-a"><i /><i /></div>
                      <div className="pdf-fig"><span /><span /><span /><span /></div>
                      <div className="pdf-cols pdf-cols-b"><i /><i /></div>
                      <Evidence s={p.s} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
