import { NextResponse } from "next/server";
import { SITE, configured, same, setThemes, unsubToken, validEmail } from "@/lib/alerts-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(req: Request) {
  const u = new URL(req.url);
  const email = (u.searchParams.get("e") || "").trim().toLowerCase();
  const tok = u.searchParams.get("t") || "";
  if (!configured() || !validEmail(email) || !same(tok, unsubToken(email))) return NextResponse.redirect(`${SITE}/manage?alerts=invalid`);
  try {
    await setThemes(email, []);
  } catch {
    return NextResponse.redirect(`${SITE}/manage?alerts=error`);
  }
  return NextResponse.redirect(`${SITE}/manage?alerts=unsubscribed`, 303);
}

export const GET = handle;
export const POST = handle; // one-click unsubscribe from the mail client (List-Unsubscribe)
