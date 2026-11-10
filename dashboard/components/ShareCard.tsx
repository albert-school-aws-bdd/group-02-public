"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLang, useT } from "@/lib/i18n/react";
import { downloadNodePng } from "@/lib/chartdl";
import { dateTxt } from "@/lib/gold";
import type { View } from "@/lib/viewcore";

type Props = {
  open: boolean;
  onClose: () => void;
  view: View | null;
  /** The filters in words, already translated. */
  filters: string[];
  title: string;
  screen: string;
  version: string;
  releaseDate: string;
  getUrl: () => string;
  /** Shown by the guided tour: no focus move, no trap, no scroll lock, not clickable. */
  passive?: boolean;
};

const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/** QR code of a link as one SVG path (generated here, no network). */
function useQr(text: string, on: boolean) {
  const [qr, setQr] = useState<{ d: string; n: number } | null>(null);
  useEffect(() => {
    if (!on || !text) return;
    let dead = false;
    import("qrcode")
      .then((m) => {
        const q = m.create(text, { errorCorrectionLevel: "L" });
        const n = q.modules.size;
        let d = "";
        for (let r = 0; r < n; r++) {
          let c = 0;
          while (c < n) {
            if (!q.modules.get(r, c)) {
              c++;
              continue;
            }
            let e = c;
            while (e < n && q.modules.get(r, e)) e++;
            d += `M${c} ${r}h${e - c}v1h-${e - c}z`;
            c = e;
          }
        }
        if (!dead) setQr({ d, n });
      })
      .catch(() => !dead && setQr(null));
    return () => {
      dead = true;
    };
  }, [text, on]);
  return qr;
}

function Mini({ view }: { view: View }) {
  const rows = view.chart.rows;
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (view.chart.kind === "years") {
    return (
      <div className="pass-years" aria-hidden="true">
        <div className="pass-bars">
          {rows.map((r) => (
            <i key={r.label} className={r.part ? "is-part" : ""} style={{ height: `${Math.max(2, (r.n / max) * 100)}%` }} />
          ))}
        </div>
        <div className="pass-axis">
          <span>{rows[0]?.label}</span>
          <span>{rows[rows.length - 1]?.label}</span>
        </div>
      </div>
    );
  }
  return (
    <ul className="pass-hbars" aria-hidden="true">
      {rows.map((r) => (
        <li key={r.label}>
          <span className="pass-hl">{r.label}</span>
          <span className="pass-hn">{r.n.toLocaleString(undefined)}</span>
          <span className="pass-ht">
            <i style={{ width: `${Math.max(1, (r.n / max) * 100)}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A pass in the style of a wallet ticket: header, perforation, body (number, filters, mini chart, QR). */
export default function ShareCard({ open, onClose, view, filters, title, screen, version, releaseDate, getUrl, passive }: Props) {
  const t = useT();
  const { lang } = useLang();
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [native, setNative] = useState(false);
  const [url, setUrl] = useState("");
  const dialog = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const back = useRef<Element | null>(null);
  const qr = useQr(url, mounted);

  // mount, then show on the next frame so the transition runs; hide, then unmount when it has played
  useEffect(() => {
    if (open) {
      back.current = document.activeElement;
      setUrl(getUrl());
      try {
        setNative(typeof navigator.share === "function");
      } catch {
        setNative(false);
      }
      setMounted(true);
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(id);
    }
    setShown(false);
    const id = window.setTimeout(() => {
      setMounted(false);
      setMsg("");
      setCopied(false);
      const b = back.current as HTMLElement | null;
      if (b && typeof b.focus === "function") b.focus({ preventScroll: true });
    }, 320);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // lock the page scroll while the card is up, move focus into it, trap Tab, close on Esc
  useEffect(() => {
    if (!mounted || passive) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = dialog.current?.querySelector<HTMLElement>("[data-first]");
    first?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !dialog.current) return;
      const list = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (!list.length) return;
      const a = document.activeElement as HTMLElement | null;
      const i = a ? list.indexOf(a) : -1;
      if (e.shiftKey && (i <= 0)) {
        e.preventDefault();
        list[list.length - 1].focus();
      } else if (!e.shiftKey && (i === list.length - 1 || i === -1)) {
        e.preventDefault();
        list[0].focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey, true);
    };
  }, [mounted, onClose, passive]);

  useEffect(() => {
    if (!msg && !copied) return;
    const id = window.setTimeout(() => {
      setMsg("");
      setCopied(false);
    }, 2600);
    return () => window.clearTimeout(id);
  }, [msg, copied]);

  const copy = useCallback(async () => {
    const link = getUrl();
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      return;
    } catch {
      /* fall through to the old way */
    }
    const ta = document.createElement("textarea");
    ta.value = link;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      setCopied(true);
    } catch {
      setMsg(t("Copy the address from your browser bar"));
    }
    document.body.removeChild(ta);
    (dialog.current?.querySelector("[data-first]") as HTMLElement | null)?.focus({ preventScroll: true });
  }, [getUrl, t]);

  const share = useCallback(async () => {
    try {
      await navigator.share({ title: `${title} · Cloud Footprint`, text: view ? `${view.headline ?? view.count.toLocaleString()} ${t("confirmed papers that used AWS")}` : undefined, url: getUrl() });
    } catch {
      /* cancelled */
    }
  }, [title, view, getUrl, t]);

  const download = useCallback(async () => {
    if (!card.current || busy) return;
    setBusy(true);
    setMsg(t("Preparing the image…"));
    try {
      await downloadNodePng(card.current, screen, filters.join(" ") || "view", {
        pad: 32,
        tweak: (c) => {
          c.style.boxShadow = "none";
        },
      });
      setMsg("");
    } catch {
      setMsg(t("The image could not be created."));
    } finally {
      setBusy(false);
    }
  }, [busy, filters, screen, t]);

  if (!mounted || !view) return null;
  const big = view.headline ?? view.count.toLocaleString(undefined);
  const unit = view.sides ? t("confirmed papers each") : view.count === view.total ? t("confirmed papers that used AWS") : t("of {total} confirmed papers that used AWS", { total: view.total.toLocaleString(undefined) });
  const words = view.sides ? [t("{a} against {b}", { a: view.sides[0], b: view.sides[1] })] : filters.length ? filters : [t("No filter: all confirmed papers")];
  const today = dateTxt(new Date().toISOString());

  return (
    <div className={`pass-back${shown ? " is-in" : ""}${passive ? " is-passive" : ""}`} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialog} className="pass-stack" role={passive ? "img" : "dialog"} aria-modal={passive ? undefined : true} aria-label={t("Share this view")}>
        <div ref={card} className="pass">
          <div className="pass-sheen" data-nodl aria-hidden="true" />
          <header className="pass-head">
            <div>
              <p className="pass-brand">Cloud Footprint</p>
              <p className="pass-sub">{t("Research papers that used AWS, 2016-2026")}</p>
            </div>
            <p className="pass-ver">{t("Data v{v} · {date}", { v: version, date: dateTxt(releaseDate) })}</p>
          </header>
          <div className="pass-perf" aria-hidden="true">
            <span className="pass-notch is-l" />
            <span className="pass-dash" />
            <span className="pass-notch is-r" />
          </div>
          <div className="pass-body">
            <p className="pass-screen">{title}</p>
            <p className="pass-big">{big}</p>
            <p className="pass-unit">{unit}</p>
            <p className="pass-words">{words.join(" · ")}</p>
            <Mini view={view} />
            <div className="pass-foot">
              <div className="pass-meta">
                <p className="pass-date">{today}</p>
                <p className="pass-trace">{t("Every number traced to a sentence, a link and the date it was read")}</p>
              </div>
              <div className="pass-qr" role="img" aria-label={t("Scan to open this view")}>
                {qr ? (
                  <svg viewBox={`-2 -2 ${qr.n + 4} ${qr.n + 4}`} shapeRendering="crispEdges" aria-hidden="true">
                    <rect x="-2" y="-2" width={qr.n + 4} height={qr.n + 4} fill="#fff" />
                    <path d={qr.d} fill="#000" />
                  </svg>
                ) : null}
              </div>
            </div>
          </div>
        </div>
        <div className={`pass-act${native ? "" : " is-3"}`} lang={lang}>
          <button type="button" className="pass-btn is-main" data-first onClick={copy}>
            {copied ? t("Copied") : t("Copy link")}
          </button>
          {native ? (
            <button type="button" className="pass-btn" onClick={share}>
              {t("Share")}
            </button>
          ) : null}
          <button type="button" className="pass-btn" onClick={download} disabled={busy}>
            {t("Download as image")}
          </button>
          <button type="button" className="pass-btn" onClick={onClose}>
            {t("Close")}
          </button>
        </div>
        <p className="pass-msg" role="status" aria-live="polite">
          {copied ? t("Link copied") : msg}
        </p>
      </div>
    </div>
  );
}
