"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useScreen } from "./Shell";
import { loadCandidates, parseRef, type CandIndex, type CandRow } from "@/lib/candidates";
import { analyse, findDoi, type Analysis, type Passage, type Section } from "@/lib/awsrules";
import { readPdf } from "@/lib/pdftext";
import { CatTags, ConfBadge } from "../explore/PaperPanel";
import { Evidence } from "../explore/ui";
import { fmt, type Paper } from "@/lib/explore";

const MAX_PAGES = 400;
const MAX_MB = 80;

type Found =
  | { state: "none"; what: string }
  | { state: "known"; row: CandRow; paper: Paper | null; viaPdf?: string };

const SECTION_TXT: Record<Section, { label: string; counts: boolean }> = {
  body: { label: "Body of the paper", counts: true },
  acknowledgements: { label: "Acknowledgements", counts: true },
  references: { label: "Reference list", counts: false },
  references_uncertain: { label: "Near the reference list", counts: true },
  after_references: { label: "After the reference list", counts: true },
};

const KNOWN: Record<string, { head: string; body: string }> = {
  M: { head: "We read it: AWS is only mentioned", body: "The full text names AWS (for example in a list of providers or as a future option), but nothing shows that the authors used it. So it is not counted." },
  R: { head: "We read it: AWS only appears in the reference list", body: "The only AWS terms sit in the bibliography, so the paper is not counted." },
  N: { head: "We read it: no AWS term in the open text", body: "The paper reached our list through a search match, but the open text we read has no AWS term. It is not counted." },
  X: { head: "No open full text we could read", body: "The paper is in our candidates, but we found no open full text for it, so we cannot say whether it used AWS." },
  P: { head: "Not read yet", body: "The paper is in our candidates; its download or its AI reading is still pending, so there is no decision yet." },
};

export function CheckScreen() {
  const s = useScreen();
  const [idx, setIdx] = useState<CandIndex | null>(null);
  const [idxErr, setIdxErr] = useState(false);
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const [found, setFound] = useState<Found | null>(null);

  // pdf
  const [busy, setBusy] = useState<null | { done: number; total: number }>(null);
  const [pdf, setPdf] = useState<null | { name: string; pages: number; chars: number; truncated: boolean; a: Analysis; doi: string }>(null);
  const [pdfErr, setPdfErr] = useState("");
  const [pdfFound, setPdfFound] = useState<Found | null>(null);
  const [drag, setDrag] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const ensure = () => {
    if (idx) return Promise.resolve(idx);
    return loadCandidates().then((i) => {
      setIdx(i);
      return i;
    });
  };
  useEffect(() => {
    // fetch the index as soon as the page opens so the first answer is instant
    loadCandidates().then(setIdx).catch(() => setIdxErr(true));
  }, []);

  const lookup = (i: CandIndex, kind: "doi" | "openalex", value: string, via?: string): Found => {
    const row = kind === "doi" ? i.byDoi.get(value) : i.byId.get(value);
    if (!row) return { state: "none", what: kind === "doi" ? value : `W${value}` };
    const paper = row.code === "C" && s.papers ? s.papers.find((p) => p.id === `W${row.id}`) || null : null;
    return { state: "known", row, paper, viaPdf: via };
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setAsked(q.trim());
    const ref = parseRef(q);
    if (!ref) {
      setBad(true);
      setFound(null);
      return;
    }
    setBad(false);
    try {
      const i = await ensure();
      setFound(lookup(i, ref.kind, ref.value));
    } catch {
      setIdxErr(true);
    }
  };

  const onFile = async (file: File | undefined | null) => {
    if (!file) return;
    setPdfErr("");
    setPdf(null);
    setPdfFound(null);
    setShowAll(false);
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
      setPdfErr("This does not look like a PDF. Drop a .pdf file.");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setPdfErr(`This file is larger than ${MAX_MB} MB. Try a smaller PDF.`);
      return;
    }
    setBusy({ done: 0, total: 0 });
    try {
      const r = await readPdf(file, (done, total) => setBusy({ done, total }));
      const a = analyse(r.text);
      const doi = findDoi(r.text);
      setPdf({ name: file.name, pages: r.pages, chars: r.chars, truncated: false, a, doi });
      if (doi) {
        try {
          const i = await ensure();
          const ref = parseRef(doi);
          if (ref) setPdfFound(lookup(i, ref.kind, ref.value, doi));
        } catch {
          /* the lookup is a bonus */
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setPdfErr(/password/i.test(msg) ? "This PDF is protected by a password, so we cannot read it." : "We could not read this file. It may be damaged or not a real PDF.");
    } finally {
      setBusy(null);
    }
  };

  const scanned = pdf ? pdf.chars < Math.max(80, pdf.pages * 40) : false;

  return (
    <div className="chk">
      <p className="chk-lede">
        Is a paper in our data? Paste its DOI or OpenAlex id, or drop its PDF to see where it names AWS. We only read papers whose text mentions AWS, 2016 to 2026.
      </p>
      <div className="chk-grid">
        <section className="chk-card" aria-labelledby="chk-a">
          <h2 id="chk-a" className="chk-h">
            Look a paper up
          </h2>
          <form onSubmit={submit} className="chk-form">
            <label htmlFor="chk-in" className="chk-l">
              DOI, OpenAlex id, or a doi.org / openalex.org link
            </label>
            <div className="chk-row">
              <input
                id="chk-in"
                className="chk-in"
                type="text"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder="10.1109/mcom.2016.7378432"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <button type="submit" className="btn-s chk-go">
                Check
              </button>
            </div>
          </form>
          <div role="status" aria-live="polite" className="chk-out">
            {idxErr ? <p className="chk-note">The candidate list could not be loaded. Reload the page to try again.</p> : null}
            {bad ? <p className="chk-note">We could not find a DOI or an OpenAlex id in “{asked}”. A DOI looks like 10.1234/abcd, an OpenAlex id like W2105685537.</p> : null}
            {found ? <FoundCard f={found} total={idx?.total} hrefTo={s.hrefTo} /> : null}
          </div>
        </section>

        <section className="chk-card" aria-labelledby="chk-b">
          <h2 id="chk-b" className="chk-h">
            Check a PDF
          </h2>
          <label
            className={`chk-drop${drag ? " is-drag" : ""}${busy ? " is-busy" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              onFile(e.dataTransfer.files?.[0]);
            }}
          >
            <input
              className="sr-only"
              type="file"
              accept="application/pdf,.pdf"
              aria-label="Choose a PDF file to check"
              onChange={(e) => {
                onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <span className="chk-drop-t">{busy ? (busy.total ? `Reading page ${busy.done} of ${busy.total}` : "Opening the file") : "Drop a PDF here or choose a file"}</span>
            <span className="chk-drop-s">The file never leaves your computer: it is read in your browser and nothing is uploaded.</span>
          </label>
          {pdfErr ? (
            <p className="chk-note" role="alert">
              {pdfErr}
            </p>
          ) : null}
        </section>
      </div>

      {pdf ? (
        <section className="chk-res" aria-labelledby="chk-r" aria-live="polite">
          <h2 id="chk-r" className="chk-h">
            Passages that name AWS in {pdf.name}
          </h2>
          <p className="chk-meta">
            {fmt(pdf.pages)} {pdf.pages === 1 ? "page" : "pages"} read · {fmt(pdf.a.passages.length)} {pdf.a.passages.length === 1 ? "passage" : "passages"}
            {pdf.a.passages.length ? ` (${fmt(pdf.a.passages.filter((p) => p.section !== "references").length)} outside the reference list)` : ""}
            {pdf.a.mturk ? ` · ${pdf.a.mturk} Mechanical Turk ${pdf.a.mturk === 1 ? "mention" : "mentions"}, never counted as AWS` : ""}
          </p>
          {scanned ? (
            <div className="chk-box">
              <p>
                <b>We could not read text in this PDF.</b> It looks like a scan (pictures of pages), so there is no text to search. Run it through OCR, or use a PDF you downloaded from the publisher or from an open repository.
              </p>
            </div>
          ) : (
            <>
              <Verdict a={pdf.a} />
              {pdf.doi ? (
                <div className="chk-doi">
                  <p className="chk-l">
                    DOI found in the PDF: <span className="mono">{pdf.doi}</span>
                  </p>
                  {pdfFound ? <FoundCard f={pdfFound} total={idx?.total} hrefTo={s.hrefTo} /> : null}
                </div>
              ) : null}
              {pdf.a.passages.length ? (
                <ol className="chk-list">
                  {(showAll ? pdf.a.passages : pdf.a.passages.slice(0, 12)).map((p, i) => (
                    <PassageItem key={i} n={i + 1} p={p} />
                  ))}
                </ol>
              ) : null}
              {pdf.a.passages.length > 12 && !showAll ? (
                <button type="button" className="btn-s" onClick={() => setShowAll(true)}>
                  Show all {fmt(pdf.a.passages.length)} passages
                </button>
              ) : null}
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}

function FoundCard({ f, total, hrefTo }: { f: Found; total?: number; hrefTo: (p: string) => string }) {
  if (f.state === "none") {
    return (
      <div className="chk-box">
        <p>
          <b>Not in our {total ? fmt(total) : "72,863"} candidates.</b> Our search only collects papers whose text mentions AWS, 2016 to 2026. This one is not in that list, so we know nothing about it ({f.what}).
        </p>
      </div>
    );
  }
  const { row, paper } = f;
  const links = (
    <p className="chk-links">
      <a className="lnk" href={`https://openalex.org/W${row.id}`} target="_blank" rel="noopener noreferrer">
        OpenAlex record
      </a>
      {row.doi ? (
        <a className="lnk" href={`https://doi.org/${row.doi}`} target="_blank" rel="noopener noreferrer">
          DOI link
        </a>
      ) : null}
    </p>
  );
  if (row.code === "C") {
    return (
      <div className="chk-box chk-yes">
        <p>
          <b>Confirmed: this paper is in our data.</b> {row.y ? `Published ${row.y}.` : ""}
        </p>
        {paper ? (
          <>
            <p className="chk-pt">{paper.t}</p>
            <p className="chk-tags">
              <CatTags p={paper} />
              <ConfBadge conf={paper.conf} />
            </p>
            <p className="pd-ev">
              <Evidence p={paper} />
            </p>
            <p className="chk-links">
              <Link className="btn-s" href={hrefTo(`/papers/${encodeURIComponent(paper.id)}`)}>
                Open its evidence page
              </Link>
            </p>
          </>
        ) : (
          <p className="chk-note">Loading its card…</p>
        )}
        {links}
      </div>
    );
  }
  const k = KNOWN[row.code] || KNOWN.P;
  return (
    <div className="chk-box">
      <p>
        <b>{k.head}.</b> {row.y ? `Published ${row.y}. ` : ""}
        {k.body}
      </p>
      {links}
    </div>
  );
}

function Verdict({ a }: { a: Analysis }) {
  const v = a.verdict;
  const CAT: Record<string, string> = { U: "Used AWS", D: "Used AWS open data", C: "Received AWS credits" };
  let head = "";
  let body = "";
  switch (v.state) {
    case "no_aws_hit":
      head = "No AWS term found";
      body = "The text names no AWS service, no instance type and no AWS link. Our rules would not count this paper.";
      break;
    case "only_refs":
      head = "AWS appears only in the reference list";
      body = "Every AWS term sits in the bibliography, which never counts. Our rules would not count this paper.";
      break;
    case "only_false_friends":
      head = "Only look-alike uses of the letters AWS";
      body = "The hits sit next to words such as weather station, welding or Amazon rainforest, so they are set aside. Our rules would not count this paper.";
      break;
    case "mention":
      head = "AWS is only mentioned";
      body = "The passages name AWS, but nothing in them says the authors ran or stored something there. Our rules would not count this paper.";
      break;
    default:
      head = `Would be read as: ${v.codes.map((c) => CAT[c]).join(" · ")}`;
      body = v.reasons.join(" ");
  }
  return (
    <div className="chk-box chk-verdict">
      <p className="chk-vh">{head}</p>
      <p>{body}</p>
      <p className="chk-warn">Preview by our keyword rules, not the AI reading: the AI reading and the human gold set decide what we count.</p>
    </div>
  );
}

function PassageItem({ n, p }: { n: number; p: Passage }) {
  const sec = SECTION_TXT[p.section];
  const parts = useMemo(() => {
    const out: { t: string; hit: boolean }[] = [];
    let at = 0;
    for (const [a, b] of [...p.marks].sort((x, y) => x[0] - y[0])) {
      if (a < at) continue;
      if (a > at) out.push({ t: p.text.slice(at, a), hit: false });
      out.push({ t: p.text.slice(a, b), hit: true });
      at = b;
    }
    if (at < p.text.length) out.push({ t: p.text.slice(at), hit: false });
    return out;
  }, [p]);
  return (
    <li className={`chk-p${sec.counts ? "" : " is-off"}`}>
      <p className="chk-ph">
        <span className="mono">#{n}</span>
        <span className="tag">{sec.label}</span>
        {!sec.counts ? <span className="chk-pn">does not count</span> : null}
        {p.falseFriend ? <span className="chk-pn">looks like a false friend, set aside</span> : null}
      </p>
      <p className="chk-pt2">
        {parts.map((x, i) => (x.hit ? <mark key={i}>{x.t}</mark> : <span key={i}>{x.t}</span>))}
      </p>
    </li>
  );
}
