// Search in plain language: turns a sentence such as "genomics papers that ran on AWS Batch since 2022"
// into filters, with our own vocabulary (no AI). What the vocabulary cannot explain stays a text query.

import { countBy, emptyFilters, type Filters, type Paper } from "./explore";

export type Chip = { kind: "years" | "field" | "subfield" | "domain" | "service" | "country" | "category" | "dataset" | "clear" | "text"; label: string };
export type Parsed = { filters: Filters; chips: Chip[]; /** Number of chips that are real filters (not the leftover text). */ n: number };

export type Vocab = {
  y0: number;
  y1: number;
  services: { short: string; long: string }[];
  fields: string[];
  domains: string[];
  subfields: string[];
  countries: string[];
  datasets: { slug: string; name: string }[];
};

export function buildVocab(papers: Paper[]): Vocab {
  const long = new Map<string, string>();
  for (const p of papers)
    for (const raw of p.svc) {
      const short = raw.replace(/\s*\(.*\)$/, "").replace(/^(Amazon|AWS) /, "");
      if (/service not specified/i.test(raw) || short === "Open Data" || short === "AWS" || short === "Amazon") continue;
      if (!long.has(short)) long.set(short, raw.replace(/\s*\(.*\)$/, ""));
    }
  let y0 = 9999;
  let y1 = 0;
  for (const p of papers) {
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  return {
    y0,
    y1,
    services: countBy(papers, (p) => p.svcS.filter((x) => x !== "Open Data"))
      .filter((c) => long.has(c.key))
      .map((c) => ({ short: c.key, long: long.get(c.key)! })),
    fields: countBy(papers, (p) => p.fld).map((c) => c.key),
    domains: countBy(papers, (p) => p.dom).map((c) => c.key),
    subfields: countBy(papers, (p) => p.sub).map((c) => c.key),
    countries: countBy(papers, (p) => p.cty).map((c) => c.key),
    datasets: [...new Map(papers.flatMap((p) => p.od.map((d) => [d.slug, d] as const))).values()],
  };
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’'`]/g, "'")
    .replace(/[–—]/g, "-");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const phrase = (p: string, plural = false) => new RegExp(`(?<![a-z0-9])${esc(norm(p)).replace(/\s+/g, "\\s+")}${plural ? "s?" : ""}(?![a-z0-9])`, "i");

// Short forms and everyday words for the AWS services (the exact short names come from the data).
const SERVICE_ALIAS: Record<string, string> = {
  "elastic compute cloud": "EC2",
  "simple storage service": "S3",
  "s3 bucket": "S3",
  "s3 buckets": "S3",
  "iot": "IoT Core",
  "dynamo": "DynamoDB",
  "sage maker": "SageMaker",
  "step function": "Step Functions",
  "elastic beanstalk": "Elastic Beanstalk",
  "k8s": "EKS",
};
// Service names that are also everyday words: they only count after "AWS" or "Amazon" (Batch is the exception asked for).
const GENERIC_SERVICE = new Set(["translate", "config", "glue", "lex", "polly", "athena", "forecast", "personalize", "connect", "neptune", "inspector", "macie", "shield", "snow", "q", "outposts", "compute", "storage", "lightsail", "wavelength", "cloudwatch logs", "mq", "cloud9", "backup", "organizations", "artifact", "sam", "machine learning", "machine image", "machine images", "vps"]);

// Everyday words for research fields, each pointing to one field, subfield or domain of the data.
const FIELD_WORDS: [string[], "fld" | "sub" | "dom", string][] = [
  [["genomics", "genomic", "genetics", "genetic", "genome", "genomes", "bioinformatics", "dna", "sequencing", "biology", "molecular biology", "biochemistry", "proteomics"], "fld", "Biochemistry, Genetics and Molecular Biology"],
  [["climate", "weather", "environment", "environmental", "ecology", "sustainability", "emissions"], "fld", "Environmental Science"],
  [["earth science", "earth sciences", "geoscience", "geology", "ocean", "oceanography", "satellite", "satellites", "remote sensing", "seismic", "geospatial", "geoscience"], "fld", "Earth and Planetary Sciences"],
  [["astronomy", "astrophysics", "physics", "telescope", "cosmology", "particle physics"], "fld", "Physics and Astronomy"],
  [["neuroscience", "neuro", "brain", "neuroimaging", "fmri", "mri"], "fld", "Neuroscience"],
  [["machine learning", "deep learning", "ai", "a.i.", "artificial intelligence", "ml", "neural network", "neural networks", "llm", "llms"], "sub", "Artificial Intelligence"],
  [["computer vision", "image recognition"], "sub", "Computer Vision and Pattern Recognition"],
  [["networking", "networks", "5g", "telecom", "telecommunications"], "sub", "Computer Networks and Communications"],
  [["cloud computing", "software engineering", "programming", "databases", "cybersecurity", "security", "computing", "informatics"], "fld", "Computer Science"],
  [["medicine", "medical", "clinical", "hospital", "hospitals", "patients", "radiology", "oncology", "cancer"], "fld", "Medicine"],
  [["health", "healthcare", "public health", "health care"], "dom", "Health Sciences"],
  [["economics", "finance", "financial", "econometrics", "banking"], "fld", "Economics, Econometrics and Finance"],
  [["business", "management", "marketing", "accounting", "enterprise"], "fld", "Business, Management and Accounting"],
  [["agriculture", "agricultural", "farming", "crops", "plants", "plant science", "agronomy"], "fld", "Agricultural and Biological Sciences"],
  [["social science", "social sciences", "sociology", "politics", "political science", "policy"], "fld", "Social Sciences"],
  [["education", "teaching", "students", "learning analytics"], "sub", "Education"],
  [["pharma", "pharmacology", "drug discovery", "drugs", "toxicology"], "fld", "Pharmacology, Toxicology and Pharmaceutics"],
  [["immunology", "microbiology", "virus", "viruses", "covid", "microbiome"], "fld", "Immunology and Microbiology"],
  [["humanities", "history", "arts", "art", "literature", "museum", "archives"], "fld", "Arts and Humanities"],
  [["maths", "math", "mathematics", "statistics"], "fld", "Mathematics"],
  [["energy", "power grid", "smart grid", "solar", "batteries"], "fld", "Energy"],
  [["decision science", "decision sciences", "operations research", "optimisation", "optimization"], "fld", "Decision Sciences"],
  [["psychology", "cognitive", "behaviour", "behavior"], "fld", "Psychology"],
  [["engineering"], "fld", "Engineering"],
  [["chemistry"], "fld", "Chemistry"],
  [["materials", "materials science"], "fld", "Materials Science"],
];

// Adjectives and short forms for countries, pointing to the names used in the data.
const COUNTRY_WORDS: Record<string, string> = {
  french: "France", spanish: "Spain", german: "Germany", italian: "Italy", british: "United Kingdom", english: "United Kingdom", scottish: "United Kingdom", uk: "United Kingdom", "u.k.": "United Kingdom", "great britain": "United Kingdom", britain: "United Kingdom",
  american: "United States", us: "United States", usa: "United States", "u.s.": "United States", "u.s.a.": "United States", america: "United States", "united states of america": "United States",
  chinese: "China", indian: "India", japanese: "Japan", brazilian: "Brazil", canadian: "Canada", australian: "Australia", dutch: "Netherlands", "the netherlands": "Netherlands", holland: "Netherlands",
  swiss: "Switzerland", swedish: "Sweden", norwegian: "Norway", danish: "Denmark", finnish: "Finland", polish: "Poland", portuguese: "Portugal", russian: "Russian Federation", russia: "Russian Federation",
  turkish: "Türkiye", turkey: "Türkiye", korean: "South Korea", "south korean": "South Korea", korea: "South Korea", mexican: "Mexico", argentine: "Argentina", argentinian: "Argentina", chilean: "Chile", colombian: "Colombia",
  egyptian: "Egypt", nigerian: "Nigeria", "south african": "South Africa", saudi: "Saudi Arabia", iranian: "Iran", israeli: "Israel", irish: "Ireland", belgian: "Belgium", austrian: "Austria", greek: "Greece",
  czech: "Czechia", "czech republic": "Czechia", hungarian: "Hungary", romanian: "Romania", singaporean: "Singapore", indonesian: "Indonesia", pakistani: "Pakistan", taiwanese: "Taiwan", vietnamese: "Vietnam",
  thai: "Thailand", malaysian: "Malaysia", kenyan: "Kenya", ghanaian: "Ghana", moroccan: "Morocco", tunisian: "Tunisia", ukrainian: "Ukraine", emirati: "United Arab Emirates", uae: "United Arab Emirates", peruvian: "Peru",
  bangladeshi: "Bangladesh", "new zealander": "New Zealand", estonian: "Estonia", slovenian: "Slovenia", serbian: "Serbia", croatian: "Croatia", jordanian: "Jordan", qatari: "Qatar", omani: "Oman", ethiopian: "Ethiopia", "sri lankan": "Sri Lanka", filipino: "Philippines", philippine: "Philippines",
};

const STOP = new Set(
  "a an the of in on at by for from with to and or that which who whose whom papers paper research researchers studies study article articles using use uses used aws amazon web services service cloud show find me list all about only ran run runs running were was is are did do does got how many what have has had been their they we our authors author published publication publications work works project projects data? that's thats it its into over under between during per than then there these those this who's give get please".split(" "),
);

export function parseQuery(input: string, v: Vocab): Parsed {
  // US / UK / UAE are only countries in capitals ("us" is an everyday word)
  let src = input.replace(/\b(U\.?S\.?A?\.?|U\.?K\.?|UAE)(?![A-Za-z0-9])/g, (m) => ({ US: " united states ", USA: " united states ", "U.S.": " united states ", "U.S.A.": " united states ", UK: " united kingdom ", "U.K.": " united kingdom ", UAE: " united arab emirates " })[m] || m);
  let s = ` ${norm(src)} `;
  const f = emptyFilters(v.y0, v.y1);
  const chips: Chip[] = [];
  const take = (re: RegExp): RegExpExecArray | null => {
    const g = new RegExp(re.source, re.flags.replace("g", ""));
    const m = g.exec(s);
    if (m) s = s.slice(0, m.index) + " " + s.slice(m.index + m[0].length);
    return m;
  };

  // ----- open datasets (first: their names contain years and numbers)
  for (const d of v.datasets) {
    const n = norm(d.name);
    const bare = n.replace(/\s*\(.*\)/, "").trim();
    const first = bare.split(/[\s/]+/)[0];
    const tries = [n, bare, d.slug.replace(/-/g, " "), first.length >= 5 && v.datasets.filter((x) => norm(x.name).startsWith(first)).length === 1 ? first : ""].filter(Boolean);
    if (f.od) break;
    for (const t of tries) {
      if (take(phrase(t))) {
        f.od = d.slug;
        chips.push({ kind: "dataset", label: `Open dataset: ${d.name}` });
        break;
      }
    }
  }

  // ----- services (longest names first; everyday words only after AWS or Amazon)
  const svcs: { short: string; long: string; keys: string[] }[] = v.services.map((x) => ({ ...x, keys: [norm(x.short), norm(x.long)] }));
  for (const [alias, short] of Object.entries(SERVICE_ALIAS)) {
    const hit = svcs.find((x) => x.short === short);
    if (hit) hit.keys.push(alias);
  }
  const found: { short: string; long: string; at: number }[] = [];
  const order = [...svcs].sort((a, b) => Math.max(...b.keys.map((k) => k.length)) - Math.max(...a.keys.map((k) => k.length)));
  for (const x of order) {
    if (found.some((y) => y.short === x.short)) continue;
    for (const k of [...new Set(x.keys)].sort((a, b) => b.length - a.length)) {
      const generic = GENERIC_SERVICE.has(norm(x.short)) && k === norm(x.short);
      const re = generic ? new RegExp(`(?<![a-z0-9])(?:aws|amazon)\\s+${esc(k)}(?![a-z0-9])`, "i") : new RegExp(`(?<![a-z0-9])(?:(?:aws|amazon)\\s+)?${esc(k).replace(/\s+/g, "\\s+")}(?![a-z0-9])`, "i");
      const m = re.exec(s);
      if (m) {
        found.push({ short: x.short, long: x.long, at: m.index });
        s = s.slice(0, m.index) + " " + s.slice(m.index + m[0].length);
        break;
      }
    }
  }
  found.sort((a, b) => a.at - b.at);
  if (found[0]) {
    f.svc = found[0].short;
    chips.push({ kind: "service", label: found[0].long });
  }
  if (found[1]) {
    f.svc2 = found[1].short;
    chips.push({ kind: "service", label: `Also names: ${found[1].long}` });
  }

  // ----- countries
  const ctyMap = new Map<string, string>();
  for (const c of v.countries) ctyMap.set(norm(c), c);
  for (const [w, c] of Object.entries(COUNTRY_WORDS)) if (ctyMap.has(norm(c)) || v.countries.includes(c)) ctyMap.set(norm(w), v.countries.includes(c) ? c : ctyMap.get(norm(c))!);
  const ctyKeys = [...ctyMap.keys()].sort((a, b) => b.length - a.length);
  for (const k of ctyKeys) {
    if (take(phrase(k))) {
      f.cty = ctyMap.get(k)!;
      chips.push({ kind: "country", label: f.cty });
      break;
    }
  }

  // ----- years
  const clampY = (y: number) => Math.max(v.y0, Math.min(v.y1, y));
  const Y = "(20\\d\\d)";
  let yr: [number, number] | null = null;
  let m: RegExpExecArray | null;
  if ((m = take(new RegExp(`(?:between\\s+|from\\s+)?${Y}\\s*(?:-|to|and|until|through|thru)\\s*${Y}`)))) yr = [Math.min(+m[1], +m[2]), Math.max(+m[1], +m[2])];
  else if ((m = take(/(?:in\s+the\s+)?(?:last|past|previous)\s+(\d{1,2})\s+years?/))) yr = [v.y1 - Math.max(1, +m[1]) + 1, v.y1];
  else if ((m = take(/(?:this|current)\s+year/))) yr = [v.y1, v.y1];
  else if ((m = take(/last\s+year/))) yr = [v.y1 - 1, v.y1 - 1];
  else if ((m = take(new RegExp(`(?:since|from|starting(?:\\s+in)?|after)\\s+${Y}`)))) yr = [/after/.test(m[0]) ? +m[1] + 1 : +m[1], v.y1];
  else if ((m = take(new RegExp(`(?:before|prior\\s+to)\\s+${Y}`)))) yr = [v.y0, +m[1] - 1];
  else if ((m = take(new RegExp(`(?:until|up\\s+to|through|thru|by|to)\\s+${Y}`)))) yr = [v.y0, +m[1]];
  else if ((m = take(new RegExp(`(?:in|during|of|for)?\\s*(?<![a-z0-9-])${Y}(?![a-z0-9-])`)))) yr = [+m[1], +m[1]];
  if (yr) {
    const a = clampY(yr[0]);
    const b = Math.max(a, clampY(yr[1]));
    if (a !== v.y0 || b !== v.y1) {
      f.y0 = a;
      f.y1 = b;
      chips.unshift({ kind: "years", label: a === b ? String(a) : `${a}-${b}` });
    }
  }

  // ----- category words
  if (take(/(?<![a-z0-9])(?:aws\s+)?(?:cloud\s+)?credits?(?![a-z0-9])/)) {
    f.cat = "C";
    chips.push({ kind: "category", label: "Received AWS credits" });
  }
  if (take(/(?<![a-z0-9])(?:aws\s+)?open[\s-]?data(?![a-z0-9])/)) {
    if (!f.cat) {
      f.cat = "D";
      chips.push({ kind: "category", label: "Used AWS open data" });
    }
  }
  if (take(/(?<![a-z0-9])(?:only\s+)?clear\s+cases?(?![a-z0-9])/)) {
    f.strict = true;
    chips.push({ kind: "clear", label: "Only clear cases" });
  }
  if (!f.cat && !f.od && take(/(?<![a-z0-9])used(?![a-z0-9])/)) {
    f.cat = "U";
    chips.push({ kind: "category", label: "Used AWS" });
  }

  // ----- fields: synonyms, then the exact names of fields, subfields and domains
  const tryField = (words: string[], kind: "fld" | "sub" | "dom", value: string, plural: boolean) => {
    const already = kind === "fld" ? f.fld : kind === "sub" ? f.x.sub : f.x.dom;
    if (already && already !== value) return false;
    const list = kind === "fld" ? v.fields : kind === "sub" ? v.subfields : v.domains;
    if (!list.includes(value)) return false;
    let hit = false;
    for (const w of [...words].sort((a, b) => b.length - a.length)) {
      if (take(phrase(w, plural)) && !hit) {
        hit = true;
        if (already) continue; // another word for a field already found
        if (kind === "fld") f.fld = value;
        else f.x[kind] = value;
        chips.push({ kind: kind === "fld" ? "field" : kind === "sub" ? "subfield" : "domain", label: value });
      } else if (hit) take(phrase(w, plural)); // further words for the same field are consumed too
    }
    return hit;
  };
  for (const [words, kind, value] of FIELD_WORDS) tryField(words, kind, value, false);
  for (const name of v.fields) tryField([name, ...name.split(/,\s*|\s+and\s+/).filter((x) => x.length > 5)], "fld", name, true);
  for (const name of v.subfields) tryField([name], "sub", name, true);
  for (const name of v.domains) tryField([name], "dom", name, true);

  // ----- leftover words become the text query
  const rest = s
    .split(/[^a-z0-9.+#-]+/)
    .map((w) => w.replace(/^[.\-+]+|[.\-+]+$/g, ""))
    .filter((w) => w && !STOP.has(w));
  if (rest.length) {
    const text = rest.join(" ");
    f.x.q = text;
    chips.push({ kind: "text", label: `Text: “${text}”` });
  }
  return { filters: f, chips, n: chips.filter((c) => c.kind !== "text").length };
}
