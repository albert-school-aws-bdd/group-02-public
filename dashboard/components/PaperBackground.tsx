import type { BgPage } from "@/lib/data";

const ROWS = 14;

export default function PaperBackground({ pages }: { pages: BgPage[] }) {
  const per = Math.ceil(pages.length / ROWS);
  const rows = Array.from({ length: ROWS }, (_, r) => pages.slice(r * per, (r + 1) * per));
  return (
    <div className="bg" aria-hidden="true">
      {rows.map((row, r) => {
        const dur = 150 + ((r * 37) % 7) * 22; // seconds, rows differ slightly
        const delay = -((r * 53) % 100);
        return (
          <div className="bg-row" key={r}>
            <div className="bg-track" style={{ animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
              {[0, 1].map((copy) => (
                <div className="bg-set" key={copy}>
                  {row.map((p, i) => (
                    <div className="page" key={i}>
                      <span className="page-t">{p.t}</span>
                      <span className="page-s">{p.s}</span>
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
