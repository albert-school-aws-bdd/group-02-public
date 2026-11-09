"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/react";
import LangSwitch from "./LangSwitch";

export default function Nav({
  savedCount,
  mac,
  onTop,
  onSearch,
  onExplore,
  papersHref,
  methodHref,
  onMcp,
  onExport,
  onSaved,
}: {
  savedCount: number;
  mac: boolean;
  onTop: () => void;
  onSearch: () => void;
  /** On the landing, Explore scrolls to the hub; elsewhere it is a link to /#hub. */
  onExplore?: () => void;
  papersHref: string;
  methodHref: string;
  onMcp: () => void;
  onExport: () => void;
  onSaved: () => void;
}) {
  const t = useT();
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);
  const go = (fn: () => void) => () => {
    setMenu(false);
    fn();
  };
  const searchIcon = (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="7.5" cy="7.5" r="5.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <path d="M11.5 11.5L16 16" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
  return (
    <header className="nav">
      <nav className="nav-in" aria-label={t("Main")}>
        <button type="button" className="nav-mark" onClick={onTop}>
          Cloud Footprint
        </button>
        <div className="nav-links">
          {onExplore ? (
            <button type="button" className="nav-link" onClick={onExplore}>{t("Explore")}</button>
          ) : (
            <Link className="nav-link" href="/#hub">{t("Explore")}</Link>
          )}
          <Link className="nav-link" href={papersHref}>{t("Papers")}</Link>
          <Link className="nav-link" href="/check">{t("Check")}</Link>
          <Link className="nav-link" href="/compare">{t("Compare")}</Link>
          <Link className="nav-link" href={methodHref}>{t("Method")}</Link>
          <button type="button" className="nav-link" onClick={onExport} aria-haspopup="dialog">{t("Data")}</button>
          <button type="button" className="nav-link" onClick={onMcp} aria-haspopup="dialog">{t("MCP")}</button>
        </div>
        <div className="nav-right">
          <button type="button" className="nav-search" onClick={onSearch} aria-label={t("Search papers")}>
            {searchIcon}
            <kbd className="nav-kbd">{mac ? "⌘K" : "Ctrl K"}</kbd>
          </button>
          <button type="button" className="nav-link nav-saved" onClick={onSaved} aria-haspopup="dialog">
            {t("Saved")} <span className="nav-count">{savedCount}</span>
          </button>
          <button type="button" className="nav-cta" onClick={onMcp} aria-haspopup="dialog">{t("Connect MCP")}</button>
          <LangSwitch />
        </div>
        <div className="nav-phone">
          <button type="button" className="nav-icon" onClick={go(onSearch)} aria-label={t("Search papers")}>
            {searchIcon}
          </button>
          <button
            type="button"
            className="nav-icon"
            aria-expanded={menu}
            aria-controls="nav-sheet"
            aria-label={menu ? t("Close menu") : t("Open menu")}
            onClick={() => setMenu((m) => !m)}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              {menu ? (
                <path d="M2 2L14 14M14 2L2 14" stroke="currentColor" strokeWidth="1.5" fill="none" />
              ) : (
                <path d="M1 4H15M1 8H15M1 12H15" stroke="currentColor" strokeWidth="1.5" fill="none" />
              )}
            </svg>
          </button>
        </div>
      </nav>
      <div id="nav-sheet" className={`nav-sheet${menu ? " is-open" : ""}`} hidden={!menu}>
        {onExplore ? (
          <button type="button" className="sheet-link" onClick={go(onExplore)}>{t("Explore")}</button>
        ) : (
          <Link className="sheet-link" href="/#hub" onClick={() => setMenu(false)}>{t("Explore")}</Link>
        )}
        <Link className="sheet-link" href={papersHref} onClick={() => setMenu(false)}>{t("Papers")}</Link>
        <Link className="sheet-link" href="/check" onClick={() => setMenu(false)}>{t("Check a paper")}</Link>
        <Link className="sheet-link" href="/compare" onClick={() => setMenu(false)}>{t("Compare")}</Link>
        <Link className="sheet-link" href={methodHref} onClick={() => setMenu(false)}>{t("Method")}</Link>
        <button type="button" className="sheet-link" onClick={go(onExport)}>{t("Data")}</button>
        <button type="button" className="sheet-link" onClick={go(onMcp)}>{t("MCP")}</button>
        <button type="button" className="sheet-link" onClick={go(() => window.dispatchEvent(new CustomEvent("cf:tour")))}>{t("Take the 60-second tour")}</button>
        <button type="button" className="sheet-link" onClick={go(onSaved)}>
          {t("Saved")} <span className="nav-count">{savedCount}</span>
        </button>
        <button type="button" className="btn btn-fill sheet-cta" onClick={go(onMcp)}>{t("Connect MCP")}</button>
        <LangSwitch className="lang-sheet" />
      </div>
    </header>
  );
}
