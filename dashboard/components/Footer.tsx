"use client";

import Link from "next/link";
import { dateTxt, type Release } from "@/lib/gold";
import { useT } from "@/lib/i18n/react";

/** Footer shared by every page: disclaimer, current data version, releases and the citation panel. */
export default function Footer({ release }: { release: Release }) {
  const t = useT();
  return (
    <footer className="footer">
      <div className="col foot">
        <p>{t("Independent student project (Albert School × AWS datathon, Group 2). Not an official AWS publication.")}</p>
        <p className="foot-meta">
          <span className="foot-ver">
            {t("Data v{v} · {date}", { v: release.version, date: dateTxt(release.date) })}
          </span>
          <Link className="foot-a" href="/releases">
            {t("Data releases")}
          </Link>
          <button type="button" className="foot-a" onClick={() => window.dispatchEvent(new CustomEvent("cf:tour"))}>
            {t("Take the tour")}
          </button>
          <button type="button" className="foot-a" onClick={() => window.dispatchEvent(new CustomEvent("cf:panel", { detail: "cite" }))} aria-haspopup="dialog">
            {t("Cite this dataset")}
          </button>
        </p>
      </div>
    </footer>
  );
}
