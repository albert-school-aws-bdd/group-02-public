"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useScreen } from "./Shell";
import THEMES from "@/lib/alert-themes.json";
import type { Paper } from "@/lib/explore";
import { fmt } from "@/lib/explore";
import { useLang, useT } from "@/lib/i18n/react";
import type { Key } from "@/lib/i18n";
import type { RefreshState } from "@/lib/data";

type Theme = (typeof THEMES)[number];

function matches(p: Paper, t: Theme): boolean {
  const r = t.match as { all?: boolean; svc?: string[]; use?: string[]; cat?: string[]; dom?: string[] };
  const x = p as unknown as { svc: string[]; use: string; cat: string[]; dom: string };
  return Boolean(r.all || r.svc?.some((s) => x.svc.includes(s)) || r.use?.includes(x.use) || r.cat?.some((c) => x.cat.includes(c)) || r.dom?.includes(x.dom));
}

const BANNER: Record<string, Key> = {
  confirmed: "Your alerts are confirmed. The next digest comes with the next weekly refresh.",
  unsubscribed: "You are unsubscribed. No more alerts will be sent to this address.",
  invalid: "This link is not valid or has expired. Subscribe again below.",
  error: "Something went wrong. Try again in a few minutes.",
};
const ERR: Record<string, Key> = {
  email: "Enter a valid e-mail address.",
  themes: "Choose at least one theme.",
  not_configured: "Alerts are not switched on yet on this website.",
  send: "The e-mail could not be sent. Try again in a few minutes.",
};

function nextMonday(): Date {
  const d = new Date();
  const add = (8 - d.getUTCDay()) % 7 || 7;
  const n = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + add, 4, 17));
  return n;
}

export function ManageScreen({ refresh }: { refresh: RefreshState }) {
  const t = useT();
  const { lang } = useLang();
  const { papers } = useScreen();
  const sp = useSearchParams();
  const banner = BANNER[sp.get("alerts") || ""];
  const [email, setEmail] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [err, setErr] = useState<Key | null>(null);
  const counts = useMemo(() => (papers ? Object.fromEntries(THEMES.map((th) => [th.id, papers.filter((p) => matches(p, th)).length])) : {}), [papers]);
  const dateFmt = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : lang, { day: "numeric", month: "long", year: "numeric" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(email.trim())) return setErr(ERR.email);
    if (!picked.length) return setErr(ERR.themes);
    setState("busy");
    try {
      const r = await fetch("/api/alerts/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), themes: picked, lang }) });
      if (r.ok) return setState("sent");
      const j = await r.json().catch(() => ({}));
      setErr(ERR[j.error as string] || ERR.send);
    } catch {
      setErr(ERR.send);
    }
    setState("idle");
  }

  const toggle = (id: string) => setPicked((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));

  return (
    <div className="chk mng">
      <p className="chk-lede">{t("Alerts for AWS teams, the weekly data refresh and the tools to plug this data into your own work.")}</p>
      {banner ? <p className="chk-box chk-yes mng-banner" role="status">{t(banner)}</p> : null}

      <section className="chk-card mng-card" aria-labelledby="mng-alerts">
        <h2 id="mng-alerts" className="chk-h">{t("Theme alerts")}</h2>
        <p className="chk-note">{t("Once a week, receive the new papers confirmed on your themes, each with the sentence that proves the use of AWS.")}</p>
        {state === "sent" ? (
          <p className="chk-box chk-yes mng-done" role="status">{t("Check your inbox: click the link in the e-mail to confirm. Nothing is sent before you confirm.")}</p>
        ) : (
          <form className="chk-form" onSubmit={submit} noValidate>
            <fieldset className="mng-themes">
              <legend className="chk-l">{t("Themes")}</legend>
              {THEMES.map((th) => (
                <label key={th.id} className={`mng-th${picked.includes(th.id) ? " is-on" : ""}`}>
                  <input type="checkbox" checked={picked.includes(th.id)} onChange={() => toggle(th.id)} />
                  <span className="mng-th-l">{th.label[lang]}</span>
                  {counts[th.id] != null ? <span className="mng-th-n">{t("{n} papers so far", { n: fmt(counts[th.id]) })}</span> : null}
                </label>
              ))}
            </fieldset>
            <label htmlFor="mng-mail" className="chk-l mng-mail-l">{t("Work e-mail")}</label>
            <div className="chk-row">
              <input id="mng-mail" className="chk-in" type="email" autoComplete="email" placeholder="name@amazon.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              <button type="submit" className="btn-s chk-go" disabled={state === "busy"}>{state === "busy" ? t("Sending…") : t("Subscribe")}</button>
            </div>
            {err ? <p className="chk-warn mng-err" role="alert">{t(err)}</p> : null}
            <p className="chk-note">{t("Double opt-in: we only store your address in our e-mail service (Resend), never on this website or in the repository. To change your themes, subscribe again with the new choice; every e-mail has an unsubscribe link.")}</p>
          </form>
        )}
      </section>

      <div className="chk-grid">
        <section className="chk-card" aria-labelledby="mng-refresh">
          <h2 id="mng-refresh" className="chk-h">{t("Automatic refresh")}</h2>
          <p className="chk-note">{t("Every Monday, a GitHub Actions job runs the same pipeline on the papers OpenAlex added during the week, then republishes this website.")}</p>
          <dl className="mng-dl">
            <div><dt>{t("Last refresh")}</dt><dd>{refresh.last_run ? dateFmt.format(new Date(refresh.last_run)) : t("Not run yet")}</dd></div>
            <div><dt>{t("Next refresh")}</dt><dd>{dateFmt.format(nextMonday())}</dd></div>
            {refresh.last_run ? (
              <>
                <div><dt>{t("New works found")}</dt><dd>{fmt(refresh.new_works || 0)}</dd></div>
                <div><dt>{t("New confirmed papers")}</dt><dd>{fmt(refresh.new_confirmed || 0)}</dd></div>
              </>
            ) : null}
          </dl>
          <ol className="mng-steps">
            <li>{t("Find the works OpenAlex added for the last two publication years.")}</li>
            <li>{t("Download their legal open full texts, keep only the passages that name AWS or Mechanical Turk.")}</li>
            <li>{t("Read them with the same written method, checked word for word.")}</li>
            <li>{t("Rebuild the inventory, publish a new data release and send the theme alerts.")}</li>
          </ol>
          <p className="chk-links"><Link href="/releases">{t("Data releases")}</Link></p>
        </section>

        <section className="chk-card" aria-labelledby="mng-tools">
          <h2 id="mng-tools" className="chk-h">{t("Plug the data into your tools")}</h2>
          <p className="chk-note">{t("Ask Claude, ChatGPT or any MCP client about these papers, or download the full table.")}</p>
          <p className="chk-links mng-btns">
            <button type="button" className="btn-s" onClick={() => window.dispatchEvent(new CustomEvent("cf:panel", { detail: "mcp" }))} aria-haspopup="dialog">{t("Connect MCP")}</button>
            <button type="button" className="btn-s" onClick={() => window.dispatchEvent(new CustomEvent("cf:panel", { detail: "export" }))} aria-haspopup="dialog">{t("Export")}</button>
          </p>
        </section>
      </div>
    </div>
  );
}
