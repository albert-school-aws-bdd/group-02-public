export default function MiniCurve({ values, y0 }: { values: number[]; y0: number }) {
  const max = Math.max(...values, 1);
  const n = values.length;
  const H = 100;
  const pts = values.map((v, i) => [((i + 0.5) / n) * 1000, H - 6 - (v / max) * (H - 18)] as const);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const last = values[n - 1];
  const lastY = ((H - 6 - (last / max) * (H - 18)) / H) * 100;
  return (
    <figure className="curve" aria-label={`Confirmed papers per year, ${y0} to ${y0 + n - 1}: ${values.join(", ")}`}>
      <div className="curve-plot">
        <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <line x1="0" x2="1000" y1={H - 5} y2={H - 5} className="curve-base" vectorEffect="non-scaling-stroke" />
          {pts.map((p, i) => (
            <line key={i} x1={p[0]} x2={p[0]} y1={H - 5} y2={H} className="curve-tick" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={d} pathLength={1} className="curve-line" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="curve-dot" style={{ left: `${((n - 0.5) / n) * 100}%`, top: `${lastY}%` }} />
        <span className="curve-val" style={{ left: `${((n - 0.5) / n) * 100}%`, top: `${lastY}%` }}>{last}</span>
      </div>
      <figcaption className="curve-years" aria-hidden="true">
        {values.map((_, i) => (
          <span key={i}>{y0 + i}</span>
        ))}
      </figcaption>
    </figure>
  );
}
