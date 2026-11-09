import { ImageResponse } from "next/og";
import { spFrom, viewOf, SCREEN_TITLES } from "@/lib/og";

export const runtime = "nodejs";

const W = 1200;
const H = 630;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const raw = u.searchParams.get("screen") || "home";
  const screen = raw in SCREEN_TITLES ? raw : "home";
  const v = viewOf(screen, spFrom(Object.fromEntries(u.searchParams.entries())));
  const max = Math.max(1, ...v.chart.rows.map((r) => r.n));
  const words = v.filters.length ? v.filters.join("  ·  ") : "All confirmed papers, 2016-2026";
  const big = v.headline ?? v.count.toLocaleString("en-US");

  const chart =
    v.chart.kind === "years" ? (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%" }}>
        <div style={{ display: "flex", alignItems: "flex-end", flex: 1, gap: 8 }}>
          {v.chart.rows.map((r) => (
            <div
              key={r.label}
              style={{
                display: "flex",
                flex: 1,
                height: `${Math.max(2, (r.n / max) * 100)}%`,
                background: r.part ? "#000" : "#fff",
                border: r.part ? "3px solid #fff" : "0",
              }}
            />
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, fontSize: 22, color: "#aaa" }}>
          <span>{v.chart.rows[0]?.label}</span>
          <span>{v.chart.rows[v.chart.rows.length - 1]?.label}</span>
        </div>
      </div>
    ) : (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", justifyContent: "center", gap: 14 }}>
        {v.chart.rows.map((r) => (
          <div key={r.label} style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: "#ddd" }}>
              <span>{r.label.length > 34 ? r.label.slice(0, 33) + "…" : r.label}</span>
              <span>{r.n.toLocaleString("en-US")}</span>
            </div>
            <div style={{ display: "flex", height: 12, marginTop: 4, background: "#222" }}>
              <div style={{ display: "flex", width: `${Math.max(1, (r.n / max) * 100)}%`, background: "#fff" }} />
            </div>
          </div>
        ))}
      </div>
    );

  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: W, height: H, background: "#000", color: "#fff", padding: 56, fontFamily: "Geist, sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#bbb" }}>
          <span style={{ color: "#fff", fontWeight: 600 }}>Cloud Footprint</span>
          <span>Research papers that used AWS, 2016-2026</span>
        </div>
        <div style={{ display: "flex", flex: 1, marginTop: 28 }}>
          <div style={{ display: "flex", flexDirection: "column", width: 560, justifyContent: "center", paddingRight: 36 }}>
            <div style={{ display: "flex", fontSize: 28, color: "#bbb" }}>{v.title}</div>
            <div style={{ display: "flex", fontSize: big.length > 12 ? 64 : big.length > 5 ? 100 : 150, fontWeight: 700, letterSpacing: -4, lineHeight: 1.05, marginTop: 6 }}>{big}</div>
            <div style={{ display: "flex", fontSize: 30, marginTop: 4 }}>{v.unit ?? (v.count === 1 ? "confirmed paper" : "confirmed papers")}</div>
            <div style={{ display: "flex", fontSize: 26, color: "#bbb", marginTop: 22, lineHeight: 1.35 }}>{words.length > 150 ? words.slice(0, 149) + "…" : words}</div>
          </div>
          <div style={{ display: "flex", width: 520, border: "2px solid #555", padding: 28 }}>{chart}</div>
        </div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 22, color: "#999" }}>
          Every number traced to a sentence, a link and the date it was read. Independent student project, not an AWS publication.
        </div>
      </div>
    ),
    { width: W, height: H, headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } },
  );
}
