"use client";

import SidePanel from "../SidePanel";
import { toggleSaved, useSaved } from "@/lib/saved";
import { humanise } from "@/lib/explore";
import type { Paper } from "@/lib/explore";
import { Evidence } from "./ui";

const CAT: Record<string, string> = { U: "Used", D: "Open data", C: "Credits" };
const SEC: Record<string, string> = {
  body: "Body of the paper",
  acknowledgements: "Acknowledgements",
  after_references: "After the references",
  references_uncertain: "Near the references",
  references: "References",
};

export function CatTags({ p }: { p: Paper }) {
  return (
    <span className="tags">
      {p.cat.map((c) => (
        <span key={c} className={`tag tag-${c}`}>
          {CAT[c] || c}
        </span>
      ))}
    </span>
  );
}

export default function PaperPanel({ paper, onClose }: { paper: Paper | null; onClose: () => void }) {
  const saved = useSaved();
  const isSaved = !!paper && saved.some((x) => x.id === paper.id);
  const row = (k: string, v: React.ReactNode) =>
    v ? (
      <div className="pd-row">
        <dt>{k}</dt>
        <dd>{v}</dd>
      </div>
    ) : null;
  const author = (n: string, a: string) => (n ? (a ? `${n}, ${a}` : n) : "");
  return (
    <SidePanel open={!!paper} title="Paper" label="Paper details" onClose={onClose}>
      {paper ? (
        <article className="pd">
          <h3 className="pd-t">{paper.t}</h3>
          <p className="pd-m">
            {paper.y}
            {paper.venue ? ` · ${paper.venue}` : ""}
          </p>
          <p className="pd-tags">
            <CatTags p={paper} />
            {paper.conf ? <span className="tag">Confidence: {paper.conf}</span> : null}
          </p>
          <blockquote className="pd-ev">
            <Evidence p={paper} />
          </blockquote>
          <p className="pd-links">
            {paper.link ? (
              <a className="btn-s" href={paper.link} target="_blank" rel="noopener noreferrer">
                Open the paper
              </a>
            ) : null}
            {paper.pdf ? (
              <a className="btn-s" href={paper.pdf} target="_blank" rel="noopener noreferrer">
                Open the text we read
              </a>
            ) : null}
            <button
              type="button"
              className="btn-s save-pd"
              aria-pressed={isSaved}
              onClick={() => toggleSaved({ id: paper.id, t: paper.t, y: paper.y, link: paper.link })}
            >
              {isSaved ? "Saved" : "Save"}
            </button>
          </p>
          <dl className="pd-dl">
            {row("Services", paper.svcS.length ? paper.svcS.join(", ") : "AWS, no specific service")}
            {row("Type of use", paper.use)}
            {row("How it is described", paper.how)}
            {row("Details", paper.det)}
            {row("Found in", SEC[paper.sec] || humanise(paper.sec))}
            {row("Field", [paper.dom, paper.fld, paper.sub].filter(Boolean).join(" › "))}
            {row("First author", author(paper.fa, paper.faAff))}
            {row("Last author", author(paper.la, paper.laAff))}
            {row("Countries", [...new Set([...paper.cty, ...paper.ctyL])].join(", "))}
            {row("Funders", paper.fundL.join("; "))}
            {row("Edge case", paper.edge ? humanise(paper.edge) : "")}
            {row("Date read", paper.read)}
            {row("OpenAlex id", paper.id)}
          </dl>
          <p className="pd-foot">Every figure on this site traces back to a sentence like the one above.</p>
        </article>
      ) : null}
    </SidePanel>
  );
}
