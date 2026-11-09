"use client";

import SidePanel from "../SidePanel";
import { toggleSaved, useSaved } from "@/lib/saved";
import Link from "next/link";
import { edgeName, humanise } from "@/lib/explore";
import type { Paper } from "@/lib/explore";
import { Evidence } from "./ui";
import { useT } from "@/lib/i18n/react";
import type { Key } from "@/lib/i18n";

const CAT: Record<string, Key> = { U: "Used", D: "Open data", C: "Credits" };
const SEC: Record<string, Key> = {
  body: "Body of the paper",
  acknowledgements: "Acknowledgements",
  after_references: "After the references",
  references_uncertain: "Near the references",
  references: "References",
};

export function CatTags({ p }: { p: Paper }) {
  const t = useT();
  return (
    <span className="tags">
      {p.cat.map((c) => (
        <span key={c} className={`tag tag-${c}`}>
          {CAT[c] ? t(CAT[c]) : c}
        </span>
      ))}
    </span>
  );
}

const CONF: Record<string, Key> = { High: "High confidence", Medium: "Medium confidence", Low: "Low confidence" };
const CONF_HELP: Record<string, Key> = {
  High: "The AI reading and the sentence agree clearly.",
  Medium: "The sentence points to use of AWS, with some room for doubt.",
  Low: "The sentence is ambiguous: treat this paper with care.",
};

export function ConfBadge({ conf }: { conf: string }) {
  const t = useT();
  if (!conf) return null;
  return (
    <span className={`tag conf conf-${conf.toLowerCase()}`} data-tip={CONF_HELP[conf] ? t(CONF_HELP[conf]) : ""}>
      {CONF[conf] ? t(CONF[conf]) : `${conf}`}
    </span>
  );
}

export function PaperDetail({ paper, pageHref, asPage }: { paper: Paper; pageHref?: string; asPage?: boolean }) {
  const t = useT();
  const saved = useSaved();
  const isSaved = saved.some((x) => x.id === paper.id);
  const row = (k: Key, v: React.ReactNode) =>
    v ? (
      <div className="pd-row">
        <dt>{t(k)}</dt>
        <dd>{v}</dd>
      </div>
    ) : null;
  const author = (n: string, a: string) => (n ? (a ? `${n}, ${a}` : n) : "");
  const Title = asPage ? "h1" : "h3";
  return (
    <article className="pd">
      <Title className={`pd-t${asPage ? " pd-t-page" : ""}`}>{paper.t}</Title>
      <p className="pd-m">
        {paper.y}
        {paper.venue ? ` · ${paper.venue}` : ""}
      </p>
      <p className="pd-tags">
        <CatTags p={paper} />
        <ConfBadge conf={paper.conf} />
      </p>
      <blockquote className="pd-ev">
        <Evidence p={paper} />
      </blockquote>
      <p className="pd-links">
        {paper.link ? (
          <a className="btn-s" href={paper.link} target="_blank" rel="noopener noreferrer">
            {t("Open the paper")}
          </a>
        ) : null}
        {paper.pdf ? (
          <a className="btn-s" href={paper.pdf} target="_blank" rel="noopener noreferrer">
            {t("Open the text we read")}
          </a>
        ) : null}
        {pageHref ? (
          <Link className="btn-s" href={pageHref}>
            {t("Open as a page")}
          </Link>
        ) : null}
        <button type="button" className="btn-s save-pd" aria-pressed={isSaved} onClick={() => toggleSaved({ id: paper.id, t: paper.t, y: paper.y, link: paper.link })}>
          {isSaved ? t("Saved") : t("Save")}
        </button>
      </p>
      <dl className="pd-dl">
        {row("Date read", paper.read || t("Not recorded"))}
        {row("AI model", paper.model)}
        {row("Services", paper.svcS.length ? paper.svcS.join(", ") : t("AWS, no specific service"))}
        {row("Type of use", paper.use)}
        {row("How it is described", paper.how)}
        {row("Details", paper.det)}
        {row("Found in", SEC[paper.sec] ? t(SEC[paper.sec]) : humanise(paper.sec))}
        {row("Field", [paper.dom, paper.fld, paper.sub].filter(Boolean).join(" › "))}
        {row("First author", author(paper.fa, paper.faAff))}
        {row("Last author", author(paper.la, paper.laAff))}
        {row("Countries", [...new Set([...paper.cty, ...paper.ctyL])].join(", "))}
        {row("Funders", paper.fundL.join("; "))}
        {row("Borderline case", paper.edge ? t("{edge}: our decision relies on a provisional rule.", { edge: t.d(edgeName(paper.edge)) }) : "")}
        {row("OpenAlex id", paper.id)}
      </dl>
      <p className="pd-foot">{t("Every figure on this site traces back to a sentence like the one above.")}</p>
    </article>
  );
}

export default function PaperPanel({ paper, onClose, pageHref }: { paper: Paper | null; onClose: () => void; pageHref?: string }) {
  const t = useT();
  return (
    <SidePanel open={!!paper} title={t("Paper")} label={t("Paper details")} onClose={onClose}>
      {paper ? <PaperDetail paper={paper} pageHref={pageHref} /> : null}
    </SidePanel>
  );
}
