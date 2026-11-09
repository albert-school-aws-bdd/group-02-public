// Keyword rules to preview what the AWS mentions of a text look like.
// A TypeScript port of code/extract_mentions.py (same AWS patterns, false friends, section detection,
// 350-character windows and rules_class). It is only a pre-filter: the AI reading and the human gold set decide.

const SERVICES =
  "EC2|S3 bucket|Simple Storage Service|Elastic Compute Cloud|SageMaker|Bedrock|Braket|Fargate|" +
  "Trainium|Inferentia|Lambda|Redshift|Athena|EMR|Elastic MapReduce|DynamoDB|Kinesis|Rekognition|" +
  "Comprehend|Textract|Transcribe|Polly|Translate|Lex|QuickSight|Glue|Batch|ParallelCluster|" +
  "Greengrass|IoT Core|CloudFront|RDS|Aurora|SQS|SNS|Step Functions|Lightsail|Elastic Beanstalk|" +
  "OpenSearch|Elasticsearch Service|HealthOmics|Nova|Titan|ECS|EKS|Cognito|API Gateway|" +
  "Machine Learning|S3|EBS|EFS|Glacier|S3 Glacier|CloudWatch|CloudFormation|Elastic Inference|" +
  "Machine Image|Educate|Ground Station|Elastic Block Store|Elastic File System|Cloud9|" +
  "WorkSpaces|AppStream|Mechanical\\b(?! Turk)|Snowball|Outposts";

// Phrases may be split by a line break in PDF text: every literal space matches any whitespace.
const sp = (s: string) => s.replace(/ /g, "\\s+");

// JavaScript has no inline (?i:...) groups: each alternative of the Python pattern is its own
// expression with its own flags; the hits are merged by position (earliest first, then in this order).
const AWS_PARTS: RegExp[] = [
  new RegExp(sp("Amazon Web Services"), "gi"),
  /\bAWS\b/g, // upper case only ("AWs" = anomalous waves, "fl aws" = split "flaws")
  /\baws\.amazon\.com/gi,
  new RegExp(sp(`\\bAmazon (?:${SERVICES})\\b`), "gi"),
  new RegExp(sp(`\\bAWS (?:${SERVICES})\\b`), "g"),
  new RegExp(sp("\\bAmazon cloud\\b"), "gi"),
  /\bEC2\b/g,
  /\bSageMaker\b/g,
  new RegExp(sp("Registry of Open Data"), "g"),
  /opendata\.aws/g,
  /\bs3:\/\/[\w.\-/]+/g,
  /\b[a-z]{1,4}\d[a-z]{0,4}(?:-flex)?\.(?:\d{0,3}x?large|metal|medium|small|micro|nano)\b/gi,
  new RegExp(sp("Open Data Sponsorship|Amazon Research Award"), "g"),
];
const MTURK_RE = /Mechanical\s+Turk|\bMTurk\b/gi;
const FF_RADIUS = 60;
const FALSE_FRIEND_RE = new RegExp(
  "weather station|weather system|American Welding Society|AWS\\s?[A-D]\\s?\\d|welding|" +
    "alcohol withdrawal|acute withdrawal|wind speed|meteorolog|who stutter|FluencyBank|" +
    "Attitudes Toward Women|available water|water storage|AWS \\(%\\)|Eurocode|EN 1992|" +
    "AWS Ocean|Ocean Energy|Software Campus|\\b[A-Z][a-z]+,? AWS[,;.]|" +
    "Amazon (?:rainforest|basin|river|forest)",
  "i",
);
const REF_HEAD = /^\W*(?:\d+\.?\s*)?(References|Bibliography|Literature Cited|Works Cited)\W*$/gim;
const AFTER_REF_HEAD =
  /^\W*(?:[A-Z\d]+\.?\s*)?(Appendix|Appendices|Supplementary|Supporting Information|Acknowledge?ments?|Funding|Data availability|Code availability)\b/gim;
const BIB_CUES = /\[\d+\]|et al\.|doi\.org|doi:|\(\d{4}\)|\b(?:19|20)\d{2}[a-z]?\.|pp\. ?\d|vol\. ?\d/gi;
const NEXT_AFTER_ACK =
  /^\W*(?:Appendix|Appendices|Supplementary|Supporting Information|[A-H](?:\.\d+)?\.?\s+[A-Z]|\d+(?:\.\d+)*\.?\s+[A-Z]|Author contributions|Data availability|Code availability|Conflicts? of interest)/gm;
const ACK_HEAD = /^\W*(?:\d+\.?\s*)?(Acknowledge?ments?|Funding|Financial support)\b/gim;

const CREDITS = new RegExp(
  "AWS Cloud Credits|credits? (?:from|by|provided by) (?:Amazon|AWS)|" +
    "(?:thank|grateful|acknowledge)\\w*[^.]{0,120}(?:Amazon Web Services|AWS)|" +
    "(?:supported|funded|sponsored) by[^.]{0,80}(?:Amazon Web Services|AWS)|" +
    "Amazon Research Award",
  "i",
);
const OPEN_DATA = /Registry of Open Data|AWS Open Data|opendata\.aws|Open Data Sponsorship|s3:\/\//i;
const USE = new RegExp(
  "\\b(?:we|our|was|were|is|are)\\b[^.]{0,80}\\b(?:ran|run|running|deployed|hosted|" +
    "trained|executed|stored|implemented|used|using|performed|conducted|launched|" +
    "accessed|downloaded|retrieved)\\b|\\b[a-z]\\d[a-z]{0,3}\\.\\d{0,2}x?large\\b",
  "i",
);
const MENTION = /such as|e\.g\.|for example|providers?|vendors?|Azure|Google Cloud|GCP|future work|could be|may be|survey|review/i;

export const WINDOW = 350;
const MERGE = 700;

export type Section = "body" | "acknowledgements" | "references" | "references_uncertain" | "after_references";

export type Passage = {
  /** Window text (whitespace collapsed). */
  text: string;
  /** Hits inside the window, as [start, end) offsets in `text`. */
  marks: [number, number][];
  terms: string[];
  section: Section;
  falseFriend: boolean;
};

export type RulesCode = "U" | "D" | "C";
export type Verdict = {
  /** Codes that fired, or [] for a mention only. */
  codes: RulesCode[];
  state: "no_aws_hit" | "only_refs" | "only_false_friends" | "mention" | "classified";
  /** Plain-English reasons, one per rule that fired. */
  reasons: string[];
};

/** Undo PDF line-break hyphenation ("Ama-\nzon") and keep AWS-based, EC2-hosted, S3-compatible. */
export function normalise(text: string): string {
  return text.replace(/(\w+)-[ \t]*\n\s*(\w)/g, (_m, left: string, right: string) => {
    const keep = left === left.toUpperCase() && /[A-Z]/.test(left) ? true : /\d/.test(left);
    return keep ? `${left}-${right}` : `${left}${right}`;
  });
}

const starts = (re: RegExp, text: string, from = 0, to = text.length) => {
  const r = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  r.lastIndex = from;
  const out: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = r.exec(text)) && m.index < to) {
    out.push(m.index);
    if (m[0].length === 0) r.lastIndex++;
  }
  return out;
};

function isHeadingLine(text: string, pos: number): boolean {
  const end = text.indexOf("\n", pos);
  const line = text.slice(pos, end !== -1 ? end : text.length).trim();
  return line.length <= 60 && !/(?:19|20)\d{2}|doi|et al|\[\d+\]|https?:\/\//i.test(line);
}

type Zone = [number, number, "body" | "acknowledgements" | "references" | "after_references"];

export function sectionZones(text: string): Zone[] {
  const n = text.length;
  const refs = starts(REF_HEAD, text);
  const refStart = refs.length && refs[refs.length - 1] > n * 0.4 ? refs[refs.length - 1] : n;
  let refEnd = n;
  if (refStart < n) {
    const after = starts(AFTER_REF_HEAD, text, refStart + 20).filter((p) => isHeadingLine(text, p));
    refEnd = after.length ? after[0] : n;
  }
  const acks = starts(ACK_HEAD, text).filter((p) => p < refStart);
  const ackStart = acks.length && acks[acks.length - 1] > n * 0.3 ? acks[acks.length - 1] : refStart;
  let ackEnd = refStart;
  if (ackStart < refStart) {
    const nxt = starts(NEXT_AFTER_ACK, text, ackStart + 20, refStart).filter((p) => isHeadingLine(text, p));
    ackEnd = nxt.length ? nxt[0] : refStart;
  }
  const zones: Zone[] = [
    [0, ackStart, "body"],
    [ackStart, ackEnd, "acknowledgements"],
    [ackEnd, refStart, "body"],
    [refStart, refEnd, "references"],
    [refEnd, n, "after_references"],
  ];
  return zones.filter((z) => z[1] > z[0]);
}

function sectionOf(pos: number, zones: Zone[], text: string, hitStart: number, hitEnd: number): Section {
  let sec: Section = zones.find((z) => z[0] <= pos && pos < z[1])?.[2] ?? "body";
  if (sec === "references") {
    const local = text.slice(Math.max(0, hitStart - 150), hitEnd + 150);
    if ((local.match(BIB_CUES) || []).length < 2) sec = "references_uncertain";
  }
  return sec;
}

type Hit = { a: number; b: number; term: string };

function awsHits(text: string): Hit[] {
  const all: (Hit & { order: number })[] = [];
  AWS_PARTS.forEach((re, order) => {
    const r = new RegExp(re.source, re.flags);
    let m: RegExpExecArray | null;
    while ((m = r.exec(text))) {
      all.push({ a: m.index, b: m.index + m[0].length, term: m[0], order });
      if (m[0].length === 0) r.lastIndex++;
    }
  });
  all.sort((x, y) => x.a - y.a || x.order - y.order);
  const out: Hit[] = [];
  let end = -1;
  for (const h of all) {
    if (h.a < end) continue; // overlaps a hit already taken (Python alternation never overlaps)
    out.push(h);
    end = h.b;
  }
  return out;
}

type Win = { s: number; e: number; hits: Hit[] };

function windowsOf(text: string, hits: Hit[]): Win[] {
  const spans: { a: number; b: number; hits: Hit[] }[] = [];
  for (const h of hits) {
    const last = spans[spans.length - 1];
    if (last && h.a - last.b < MERGE) {
      last.b = h.b;
      last.hits.push(h);
    } else spans.push({ a: h.a, b: h.b, hits: [h] });
  }
  return spans.map((s) => ({ s: Math.max(0, s.a - WINDOW), e: Math.min(text.length, s.b + WINDOW), hits: s.hits }));
}

const nearFalseFriend = (text: string, hits: Hit[]) =>
  hits.every((h) => FALSE_FRIEND_RE.test(text.slice(Math.max(0, h.a - FF_RADIUS), h.b + FF_RADIUS)));

/** Collapse whitespace the way the Python does, keeping track of where each hit lands. */
function collapse(text: string, s: number, e: number, hits: Hit[]): { text: string; marks: [number, number][] } {
  let out = "";
  let prevSpace = true; // strip leading
  const map = new Array<number>(e - s + 1);
  for (let i = s; i < e; i++) {
    map[i - s] = out.length;
    const ch = text[i];
    if (/\s/.test(ch)) {
      if (!prevSpace) {
        out += " ";
        prevSpace = true;
      }
    } else {
      out += ch;
      prevSpace = false;
    }
  }
  map[e - s] = out.length;
  const marks: [number, number][] = hits.map((h) => [map[h.a - s], Math.min(out.length, map[h.b - s])]);
  return { text: out, marks };
}

export function rulesClass(body: string): { codes: RulesCode[]; reasons: string[] } {
  const codes: RulesCode[] = [];
  const reasons: string[] = [];
  if (CREDITS.test(body)) {
    codes.push("C");
    reasons.push("It thanks AWS or names AWS credits, an award or funding.");
  }
  if (OPEN_DATA.test(body)) {
    codes.push("D");
    reasons.push("It points to the AWS open data registry or to an s3:// data location.");
  }
  if (USE.test(body) && !(MENTION.test(body) && !/\bwe\b/i.test(body))) {
    codes.push("U");
    reasons.push("It describes running or storing something on AWS, or names an instance type.");
  }
  return { codes, reasons };
}

export type Analysis = {
  passages: Passage[];
  mturk: number;
  verdict: Verdict;
};

export function analyse(raw: string): Analysis {
  const text = normalise(raw);
  const zones = sectionZones(text);
  const hits = awsHits(text);
  const wins = windowsOf(text, hits);
  const passages: Passage[] = wins.map((w) => {
    const sec = sectionOf(w.hits[0].a, zones, text, w.hits[0].a, w.hits[w.hits.length - 1].b);
    const c = collapse(text, w.s, w.e, w.hits);
    return {
      text: c.text,
      marks: c.marks,
      terms: [...new Set(w.hits.map((h) => h.term))],
      section: sec,
      falseFriend: nearFalseFriend(text, w.hits),
    };
  });
  const mturk = windowsOf(text, (() => {
    const r = new RegExp(MTURK_RE.source, MTURK_RE.flags);
    const out: Hit[] = [];
    let m: RegExpExecArray | null;
    while ((m = r.exec(text))) out.push({ a: m.index, b: m.index + m[0].length, term: m[0] });
    return out;
  })()).length;

  const readable = passages.filter((p) => p.section !== "references");
  const bodyWins = readable.filter((p) => !p.falseFriend);
  let verdict: Verdict;
  if (!passages.length) verdict = { codes: [], state: "no_aws_hit", reasons: [] };
  else if (!readable.length) verdict = { codes: [], state: "only_refs", reasons: [] };
  else if (!bodyWins.length) verdict = { codes: [], state: "only_false_friends", reasons: [] };
  else {
    const { codes, reasons } = rulesClass(bodyWins.map((p) => p.text).join(" "));
    verdict = { codes, state: codes.length ? "classified" : "mention", reasons };
  }
  return { passages, mturk, verdict };
}

/** First DOI found in a text (trailing punctuation removed, lower case), or "". */
export function findDoi(text: string): string {
  const m = /\b10\.\d{4,9}\/[^\s"<>]+/.exec(text);
  return m ? m[0].replace(/[).,;:\]}]+$/, "").toLowerCase() : "";
}
