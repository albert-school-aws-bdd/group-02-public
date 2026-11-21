import { NextResponse } from "next/server";
import { SITE, THEME_IDS, configured, confirmToken, same, setThemes, validEmail } from "@/lib/alerts-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const email = (u.searchParams.get("e") || "").trim().toLowerCase();
  const themes = (u.searchParams.get("th") || "").split(",").filter((t) => THEME_IDS.includes(t));
  const tok = u.searchParams.get("t") || "";
  if (!configured() || !validEmail(email) || !themes.length || !same(tok, confirmToken(email, themes)))
    return NextResponse.redirect(`${SITE}/manage?alerts=invalid`);
  try {
    await setThemes(email, themes);
  } catch {
    return NextResponse.redirect(`${SITE}/manage?alerts=error`);
  }
  return NextResponse.redirect(`${SITE}/manage?alerts=confirmed`);
}
