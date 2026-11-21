import { NextResponse } from "next/server";
import THEMES from "@/lib/alert-themes.json";
import { SITE, THEME_IDS, configured, confirmToken, sendMail, validEmail } from "@/lib/alerts-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COPY = {
  en: { s: "Confirm your Research Cloud Footprint alerts", h: "Confirm your alerts", p: "You asked to receive, once a week, the new research papers that use AWS on these themes:", b: "Confirm", n: "If you did not ask for this, ignore this e-mail: nothing will be sent." },
  fr: { s: "Confirmez vos alertes Research Cloud Footprint", h: "Confirmez vos alertes", p: "Vous avez demandé à recevoir, une fois par semaine, les nouveaux articles de recherche qui utilisent AWS sur ces thèmes :", b: "Confirmer", n: "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail : rien ne vous sera envoyé." },
  es: { s: "Confirma tus alertas de Research Cloud Footprint", h: "Confirma tus alertas", p: "Pediste recibir, una vez por semana, los nuevos artículos de investigación que usan AWS sobre estos temas:", b: "Confirmar", n: "Si no lo pediste, ignora este correo: no se enviará nada." },
  it: { s: "Conferma i tuoi avvisi Research Cloud Footprint", h: "Conferma i tuoi avvisi", p: "Hai chiesto di ricevere, una volta alla settimana, i nuovi articoli di ricerca che usano AWS su questi temi:", b: "Conferma", n: "Se non l’hai chiesto tu, ignora questa e-mail: non verrà inviato nulla." },
} as const;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function POST(req: Request) {
  if (!configured()) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  const themes = (Array.isArray(body.themes) ? body.themes : []).filter((t: unknown) => THEME_IDS.includes(String(t))).map(String);
  const lang = (["en", "fr", "es", "it"].includes(body.lang) ? body.lang : "en") as keyof typeof COPY;
  if (!validEmail(email)) return NextResponse.json({ error: "email" }, { status: 400 });
  if (!themes.length) return NextResponse.json({ error: "themes" }, { status: 400 });
  const c = COPY[lang];
  const url = `${SITE}/api/alerts/confirm?e=${encodeURIComponent(email)}&th=${themes.join(",")}&t=${confirmToken(email, themes)}`;
  const names = themes.map((id: string) => esc(THEMES.find((t) => t.id === id)!.label[lang])).join("</li><li>");
  const html = `<div style="font-family:-apple-system,Segoe UI,sans-serif;max-width:560px;margin:auto;color:#111"><h2>${c.h}</h2><p>${c.p}</p><ul><li>${names}</li></ul><p><a href="${url}" style="display:inline-block;background:#111;color:#fff;padding:12px 22px;text-decoration:none">${c.b}</a></p><p style="color:#888;font-size:13px">${c.n}</p><p style="color:#aaa;font-size:12px">Research Cloud Footprint · Group 2 (Albert School × AWS)</p></div>`;
  try {
    await sendMail(email, c.s, html);
  } catch {
    return NextResponse.json({ error: "send" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
