"use client";

import Link from "next/link";
import { dateTxt, type Release } from "@/lib/gold";

/** Footer shared by every page: disclaimer, current data version, releases and the citation panel. */
export default function Footer({ release }: { release: Release }) {
  return (
    <footer className="footer">
      <div className="col foot">
        <p>Independent student project (Albert School × AWS datathon, Group 2). Not an official AWS publication.</p>
        <p className="foot-meta">
          <span className="foot-ver">
            Data v{release.version} · {dateTxt(release.date)}
          </span>
          <Link className="foot-a" href="/releases">
            Data releases
          </Link>
          <button type="button" className="foot-a" onClick={() => window.dispatchEvent(new CustomEvent("cf:tour"))}>
            Take the tour
          </button>
          <button type="button" className="foot-a" onClick={() => window.dispatchEvent(new CustomEvent("cf:panel", { detail: "cite" }))} aria-haspopup="dialog">
            Cite this dataset
          </button>
        </p>
      </div>
    </footer>
  );
}
