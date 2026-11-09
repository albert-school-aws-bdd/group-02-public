"use client";

import { useCopy } from "./McpPanel";
import { SITE_URL } from "@/lib/site";
import { DATASET_TITLE, dateTxt, type Release } from "@/lib/gold";

export const REPO_URL = "https://github.com/albert-school-aws-bdd/group-02";

export function citations(r: Release) {
  const year = (r.date || "").slice(0, 4) || "2026";
  const AUTHORS = "Biaggi, L., Desert, E., Gay-Para, V., Kerrinckx, L.-P., Perotti, S., & Tarifa Stamenova, C."; // Albert School Group 2, alphabetical
  const apa = `${AUTHORS}. (${year}). ${DATASET_TITLE} (Version ${r.version}) [Data set]. Albert School × AWS datathon. ${SITE_URL}. Source code and full inventory: ${REPO_URL}`;
  const bib = `@dataset{cloud_footprint_${year}_v${r.version.replace(/\W+/g, "_")},
  title     = {${DATASET_TITLE}},
  author    = {Biaggi, L{\\'e}na and Desert, Esteban and Gay-Para, Victor and Kerrinckx, L{\\'e}o-Paul and Perotti, Susanna and Tarifa Stamenova, Cristian},
  year      = {${year}},
  version   = {${r.version}},
  date      = {${r.date}},
  publisher = {Albert School},
  url       = {${SITE_URL}},
  note      = {Independent student project, Albert School x AWS datathon. Source code: ${REPO_URL}}
}`;
  return { apa, bib };
}

export default function CitePanel({ release }: { release: Release }) {
  const { id, copy } = useCopy();
  const { apa, bib } = citations(release);
  const block = (key: string, label: string, text: string, pre?: boolean) => (
    <div className="code">
      <div className="code-bar">
        <span>{label}</span>
        <button type="button" className="btn-s" onClick={() => copy(key, text)} aria-live="polite">
          {id === key ? "Copied" : "Copy"}
        </button>
      </div>
      {pre ? <pre>{text}</pre> : <p className="cite-txt">{text}</p>}
    </div>
  );
  return (
    <div className="mcp">
      <p className="mcp-lede">
        Cite the dataset as of data v{release.version} ({dateTxt(release.date)}). For a single claim, also cite the paper page and its evidence sentence.
      </p>
      {block("apa", "APA", apa)}
      {block("bib", "BibTeX", bib, true)}
      <p className="exp-note">
        Counts are provisional and will change in later releases: always give the version. See <a href="/releases">all releases</a>.
      </p>
    </div>
  );
}
