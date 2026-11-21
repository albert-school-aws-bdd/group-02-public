// Theme alerts, server side: double opt-in subscriptions kept in Resend audiences ("alerts:<theme id>").
// No e-mail address is stored on this website or in the repository. code/alerts.py sends the weekly digests.
// Environment (Vercel): RESEND_API_KEY, ALERTS_FROM, ALERTS_SECRET (same value as the GitHub secret).
import { createHmac, timingSafeEqual } from "node:crypto";
import THEMES from "./alert-themes.json";

export const THEME_IDS = THEMES.map((t) => t.id);
const API = "https://api.resend.com";
export const SITE = (process.env.SITE_URL || "https://aws-research-footprint.vercel.app").replace(/\/$/, "");

export const configured = () => Boolean(process.env.RESEND_API_KEY && process.env.ALERTS_FROM && process.env.ALERTS_SECRET);
export const validEmail = (e: string) => e.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(e);

const mac = (msg: string) => createHmac("sha256", process.env.ALERTS_SECRET!).update(msg).digest("hex").slice(0, 32);
export const unsubToken = (email: string) => mac(email.toLowerCase()); // same as code/alerts.py
export const confirmToken = (email: string, themes: string[]) => mac(`confirm|${email.toLowerCase()}|${[...themes].sort().join(",")}`);
export const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

async function resend(method: string, path: string, body?: unknown) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(API + path, {
      method,
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 600 * 2 ** i)); continue; }
    if (!r.ok && !(method === "DELETE" && r.status === 404)) throw new Error(`Resend ${method} ${path}: ${r.status} ${await r.text()}`);
    return r.status === 204 ? {} : r.json().catch(() => ({}));
  }
  throw new Error("Resend rate limit");
}

async function audiences(): Promise<Record<string, string>> {
  const list = (await resend("GET", "/audiences")).data || [];
  const out: Record<string, string> = {};
  for (const a of list) if (String(a.name).startsWith("alerts:")) out[String(a.name).slice(7)] = a.id;
  return out;
}

/** Make the subscriber's themes exactly `themes` (an empty list unsubscribes from everything). */
export async function setThemes(email: string, themes: string[]) {
  const aud = await audiences();
  for (const id of THEME_IDS) {
    if (themes.includes(id)) {
      if (!aud[id]) aud[id] = (await resend("POST", "/audiences", { name: `alerts:${id}` })).id;
      await resend("POST", `/audiences/${aud[id]}/contacts`, { email, unsubscribed: false });
    } else if (aud[id]) {
      await resend("DELETE", `/audiences/${aud[id]}/contacts/${encodeURIComponent(email)}`);
    }
  }
}

export async function sendMail(to: string, subject: string, html: string) {
  await resend("POST", "/emails", { from: process.env.ALERTS_FROM, to: [to], subject, html });
}
