"""Theme alerts: e-mail the new confirmed papers to the people who subscribed to their themes.

Subscriptions are made on the website (Manage page, double opt-in) and kept in Resend audiences, one per
theme ("alerts:<theme id>"); no e-mail address is stored in this repository. Themes and their matching
rules: dashboard/lib/alert-themes.json (the website uses the same file).

    python code/alerts.py --ids W123 W456      # papers to announce (code/refresh.py passes the new ones)
    python code/alerts.py --ids W123 --dry-run # print who would get what, send nothing

Environment: RESEND_API_KEY, ALERTS_FROM (e.g. "Research Cloud Footprint <alerts@your-domain>"),
ALERTS_SECRET (same value as on Vercel: signs the unsubscribe links), SITE_URL (optional).
"""

import argparse
import hashlib
import hmac
import html
import json
import os
import time
import urllib.parse

import requests

import config

API = "https://api.resend.com"
SITE = os.environ.get("SITE_URL", "https://aws-research-footprint.vercel.app").rstrip("/")
THEMES = json.loads((config.ROOT / "dashboard" / "lib" / "alert-themes.json").read_text(encoding="utf-8"))
PAPERS = config.ROOT / "dashboard" / "public" / "data" / "papers.json"
MAX_PER_MAIL = 40


def matches(p: dict, t: dict) -> bool:
    r = t["match"]
    return bool(r.get("all") or set(p["svc"]) & set(r.get("svc", [])) or p["use"] in r.get("use", [])
                or set(p["cat"]) & set(r.get("cat", [])) or p["dom"] in r.get("dom", []))


def token(email: str) -> str:
    return hmac.new(os.environ["ALERTS_SECRET"].encode(), email.lower().encode(), hashlib.sha256).hexdigest()[:32]


def resend(method: str, path: str, **kw) -> dict:
    for attempt in range(5):
        r = requests.request(method, API + path, headers={"Authorization": f"Bearer {os.environ['RESEND_API_KEY']}"},
                             timeout=60, **kw)
        if r.status_code == 429:
            time.sleep(2 ** attempt)
            continue
        r.raise_for_status()
        return r.json()
    raise RuntimeError(f"Resend kept rate-limiting {path}")


def subscribers() -> dict[str, set[str]]:
    """email -> theme ids, from the Resend audiences named alerts:<theme>."""
    subs: dict[str, set[str]] = {}
    for a in resend("GET", "/audiences").get("data", []):
        if not a["name"].startswith("alerts:"):
            continue
        theme = a["name"].split(":", 1)[1]
        for c in resend("GET", f"/audiences/{a['id']}/contacts").get("data", []):
            if not c.get("unsubscribed"):
                subs.setdefault(c["email"].lower(), set()).add(theme)
        time.sleep(0.6)
    return subs


def body(email: str, papers: list[dict], themes: list[str]) -> str:
    names = {t["id"]: t["label"]["en"] for t in THEMES}
    rows = []
    for p in papers[:MAX_PER_MAIL]:
        rows.append(
            f'<tr><td style="padding:14px 0;border-bottom:1px solid #e5e5e5">'
            f'<a href="{SITE}/papers/{p["id"]}" style="color:#111;font-weight:600;text-decoration:none">{html.escape(p["t"] or "")}</a>'
            f'<div style="color:#666;font-size:13px;margin:4px 0">{p["y"]} · {html.escape(", ".join(p["svc"][:4]) or "AWS")}'
            f' · {html.escape(p["venue"] or "")}</div>'
            f'<div style="font-size:14px;color:#333;border-left:3px solid #ff9900;padding-left:10px">“{html.escape(p["s"] or "")}”</div>'
            f'</td></tr>')
    more = (f'<p>And {len(papers) - MAX_PER_MAIL} more on <a href="{SITE}/papers">the website</a>.</p>'
            if len(papers) > MAX_PER_MAIL else "")
    unsub = f"{SITE}/api/alerts/unsubscribe?e={urllib.parse.quote(email)}&t={token(email)}"
    return (f'<div style="font-family:-apple-system,Segoe UI,sans-serif;max-width:640px;margin:auto;color:#111">'
            f'<h2 style="margin-bottom:4px">{len(papers)} new research paper{"s" if len(papers) > 1 else ""} using AWS</h2>'
            f'<p style="color:#666;margin-top:0">Your themes: {html.escape(", ".join(names.get(t, t) for t in themes))}. '
            f'Each paper is confirmed by reading its open full text; the quoted sentence is copied verbatim from it.</p>'
            f'<table style="width:100%;border-collapse:collapse">{"".join(rows)}</table>{more}'
            f'<p style="color:#999;font-size:12px;margin-top:24px">Research Cloud Footprint, Group 2 (Albert School × AWS). '
            f'<a href="{unsub}" style="color:#999">Unsubscribe</a> · <a href="{SITE}/manage" style="color:#999">Change themes</a></p></div>')


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--ids", nargs="+", required=True)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    if not os.environ.get("RESEND_API_KEY"):
        print("RESEND_API_KEY not set: no alert sent")
        return
    ids = set(a.ids)
    new = [p for p in json.loads(PAPERS.read_text(encoding="utf-8")) if p["id"] in ids]
    new.sort(key=lambda p: (p["date"] or ""), reverse=True)
    by_theme = {t["id"]: [p for p in new if matches(p, t)] for t in THEMES}
    sent = 0
    for email, themes in subscribers().items():
        seen, papers = set(), []
        for t in sorted(themes):
            for p in by_theme.get(t, []):
                if p["id"] not in seen:
                    seen.add(p["id"])
                    papers.append(p)
        if not papers:
            continue
        if a.dry_run:
            print(f"{email}: {len(papers)} papers ({', '.join(sorted(themes))})")
            continue
        resend("POST", "/emails", json={
            "from": os.environ["ALERTS_FROM"], "to": [email],
            "subject": f"{len(papers)} new paper{'s' if len(papers) > 1 else ''} using AWS",
            "html": body(email, papers, sorted(themes)),
            "headers": {"List-Unsubscribe": f"<{SITE}/api/alerts/unsubscribe?e={urllib.parse.quote(email)}&t={token(email)}>"}})
        sent += 1
        time.sleep(0.6)  # Resend: 2 requests per second
    print(f"alerts: {len(new)} new papers, {sent} e-mails sent")


if __name__ == "__main__":
    main()
