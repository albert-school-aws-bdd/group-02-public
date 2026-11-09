# Dashboard spec (single source of truth for every build pass)

Status: decisions taken with Léo-Paul on 9 Nov 2026. Items marked **OPEN** still need his choice. Every build pass reads this file first, changes only what the pass is about, and updates the "Build log" at the end.

## Purpose
A public website where AWS people and the jury see, for 2016-2026, which research papers actually USED AWS (not just mentioned it), and can trace every number to a verbatim sentence, a link and the date it was read. Kit requirements: filters on year, field, country and service; every chart clicks through to the evidence sentence.

## Stack and hosting
- Next.js (App Router) + TypeScript, deployed on **Vercel** (team "AWS ALBERT SCHOOL", project root directory `dashboard`).
- Data: static JSON produced by `python code/export_dashboard.py` into `dashboard/public/data/` (`papers.json`, `funnel.json`, `meta.json`). The site never calls Python; a new push = a new build.
- Same project serves a **working MCP server** (see below).
- Everything user-facing in English. Footer: "Independent student project (Albert School × AWS datathon, Group 2). Not an official AWS publication." No AWS logo or trademark styling.

## Visual identity (decided)
- **Black and white only.** Background pure black `#000`, text white `#fff`, greys for secondary text and hairlines. No accent colour; emphasis by white fills and weight.
- **Fonts: specimen 10 "Rounded futurist"**: titles **Unbounded** (300 / 500), text **Manrope** (400 / 500), numbers and labels **JetBrains Mono**. Loaded with `next/font/google`.
- **Square corners everywhere**: buttons, inputs, panels, cards (`border-radius: 0`).
- Thin white hairline borders (1px, ~20 % white) on outlined elements.
- Dark only (the design is deliberately single-theme), still readable and accessible (contrast, focus rings, keyboard).
- Respect `prefers-reduced-motion`: animations become static.

## Landing: a pinned, scroll-driven opening (two stages, one screen)
The first screen is **pinned** (sticky full-viewport stage) for about two screen-heights of scrolling. The page does not move: scrolling drives what happens inside the stage (scroll-linked animation, e.g. Framer Motion `useScroll` / GSAP ScrollTrigger pin). After stage 2 the stage unpins and the Explore story scrolls normally.

**Background, always on (both stages):** many horizontal rows of paper pages (title + first lines of real papers from our data, rendered as text blocks) flowing **left to right**, rows at slightly different speeds, dense enough to feel like an enormous mass of papers; very low opacity (~5-8 %). Pauses with reduced motion.

**Stage 1, on arrival (scroll 0 %):**
- Title (Unbounded): "Who actually ran their research on AWS?" (wording **OPEN**).
- A short explanation, two lines: out of tens of thousands of papers that mention AWS, how many actually used it, and how we know (every number traced to a sentence, a link and the date it was read).
- Three or four key figures (JetBrains Mono), counting up: candidates screened, full texts read, papers confirmed, years covered.
- A small "scroll" cue.

**Stage 2, revealed by scrolling (scroll 0 → 100 % of the pin):**
- The stage-1 text moves up and fades (title shrinks to a small header line), while the tools rise into place:
  - the **search bar** (square, full content width, `⌘K` / Ctrl K hint) with the **white border beam** running around it (a short white light segment, fast along the long sides, slowing at the corners, speeding up again); only the search bar has it;
  - under it, **three square buttons in one row**, together exactly as wide as the search bar:
    - **Explore** (outlined: white hairline, white text) → scrolls into the story;
    - **Export** (outlined) → side panel: what (confirmed papers / all papers / evidence sentences / current filtered view), format (CSV / JSON), fields; downloads the file;
    - **Connect MCP** (**filled white, black text**: the primary action) → panel with the MCP URL, a copy button, and ready-to-paste config for Claude Desktop, Claude Code, Kiro and Cursor.
- Reverse scrolling plays it backwards. With reduced motion: both stages are shown stacked, no pin.
- The search bar opens a command palette (papers by title, services, fields, countries, institutions; Enter opens the paper or applies the filter). `⌘K` works from anywhere on the site.

## Explore: one scrolling story (8 sections)
A sticky, minimal filter bar appears once the user scrolls past the landing: year range, field, country, service, category (Used / Open data / Credits), strict vs broad count. Filters apply to every section and are kept in the URL hash.
1. **Growth**: confirmed papers per year, stacked Used / Open data / Credits, drawn in on scroll.
2. **Services**: which AWS services, ranked, and how each evolves by year.
3. **Fields**: domains and fields × year (heatmap or bars), and the services each field uses.
4. **Countries and institutions**: first-author countries on a **spectacular world map** (decided: d3-geo + world-atlas topojson bundled from npm, black land, white hairline borders, countries shaded in greys by number of confirmed papers, dots or glow on hover, animated reveal), with a ranked list beside it, institution types, top institutions.
5. **What AWS is used for**: type of use over time, how the use is described, details (instance types, models).
6. **Credits and funding**: papers that thank AWS for credits, funders.
7. **Method and coverage**: funnel per year (candidates → full text read → AWS in body → read by AI → confirmed), why mentions do not count (reasons), sources, provisional status, and a slot for the human gold-set precision / recall.
8. **Paper explorer**: searchable, filterable list; clicking a paper opens a side panel with the evidence sentence highlighted, authors, field, services, link to the paper, link to the open text read, date read, confidence, AI model.
Every bar, cell, country or line point is clickable and opens the explorer filtered to the papers behind it.

## MCP server (working, read-only)
- Route in the same Next.js app (e.g. `/api/mcp`, Streamable HTTP), no login, read-only, rate-limited by Vercel defaults.
- Tools: `search_papers(query, year_from, year_to, field, country, service, category, limit)`, `get_paper(openalex_id)` (all fields + evidence sentence + links), `stats(group_by: year|service|field|country|type_of_use, filters)`, `method()` (sources, definitions, coverage, limits).
- Same data files as the site. Answers always include the evidence sentence and the links, so whatever an AI says from it stays traceable.

## Animations (all subtle, all disabled by reduced motion)
- Pinned two-stage landing driven by scroll (above).
- Border beam on the search bar.
- Paper pages flowing left to right in the landing background.
- Numbers counting up; charts drawing in when they enter the viewport; smooth panel slides for Export / Connect MCP / paper details.

## Pass 2 changes (requested by Léo-Paul after seeing pass 1 live)
1. **Key figures**: the 4 figures share one baseline and one style; "11 / years covered / 2016 to 2026" must align exactly with the other three (same number size, same label position; put "2016-2026" as the label line, not a third line).
2. **Centre everything** on the landing: title, explanation, figures, search bar, buttons, scroll cue (centred at the bottom).
3. **Background = real-looking PDF pages** instead of boxes: portrait A4-ratio pages (about 1 : 1.414) flowing left to right in rows. Each page: a bold title line (real paper title), an author/venue line, body set in two columns of thin grey text lines, one figure/table block, and the paper's AWS evidence sentence as real text with a faint highlight. More visible than pass 1 (pages at ~12-15 % opacity) with a radial vignette that darkens the centre so the foreground stays readable. Transform-only animation, rows at different speeds.
4. **Navbar** (fixed top, black with 1px bottom hairline, square):
   - left: wordmark "Cloud Footprint" (Unbounded), click = back to top;
   - centre: links Explore · Method · Data · MCP (anchor links into the story; Data opens the Export panel, MCP the Connect MCP panel);
   - right: a search icon showing `⌘K` (opens/focuses search), a **Saved** item with a count (papers the visitor bookmarks, kept in localStorage with try/catch; opens a panel listing them), and a small **Connect MCP** button (filled white, black text).
   - On phones: wordmark + search icon + a menu button (square sheet with the links, Saved and Connect MCP).
5. **Stage 2 less empty** (around the search bar and buttons, all centred, in this order under the buttons):
   - **Search suggestions**: "Try: Bedrock · genomics · quantum · 2024 · Germany" as small square chips; clicking fills the search.
   - **Live evidence**: one random confirmed paper; its evidence sentence types out letter by letter (JetBrains Mono, with the matched AWS term in white, the rest grey), then title · year · link; switches to another paper every ~6 s. Static with reduced motion.
   - **Mini curve 2016-2026**: a thin white line of confirmed papers per year with the 11 year ticks, endpoint emphasised; draws in when stage 2 appears.
   - **Services strip**: one line "EC2 412 · S3 230 · SageMaker 95 · …" (top 6 services, computed from papers.json svc).
   Keep generous spacing; nothing overlaps the buttons; fits in one 1440×900 screen and stacks cleanly at 390px.

## Pass 5 changes: separate screens + honest numbers (decided 9 Nov after the critical review)
Information architecture (replaces the single long Explore scroll):
- `/` keeps the landing exactly as it is (stages 1-2, navbar). Right after stage 2: a **hub** with 4 key-fact tiles (papers confirmed, full texts read, top service, top country) and **7 cards** (Growth, Services, Fields, Countries, Usage, Funding, Method), each with a computed one-line takeaway and a tiny monochrome preview; plus a wide "Browse all papers" card. Explore button scrolls to the hub.
- Routes: `/growth`, `/services`, `/fields`, `/countries`, `/usage`, `/funding`, `/method`, `/papers`, and `/papers/[id]` (shareable evidence page; also openable as the side panel from lists, with browser back closing it).
- Shared layout for these routes: slim bar under the navbar with "← All sections", the screen title, a "Filters" control with visible chips of active filters ("Filters: 2019-2024 · Medicine ×"), and a reset. Filters live in the query string (`?y=2019-2024&fl=Medicine&c=Germany&s=EC2&k=used`) and are carried by every internal link. Method keeps only the year range (say so).
- Navbar links become: Explore (hub) · Papers · Method · MCP.
- Each screen = one main chart + its takeaway + the list of matching papers (top 10, "see all" → /papers with filters).

Honest numbers:
- 2026 is a partial year (data to early November; OpenAlex indexing lags): hatched bar labelled "2026 (to Nov)" everywhere, and takeaways never describe 2025→2026 as a decline or a peak.
- Next to counts per year, show the **rate**: confirmed ÷ full texts read, per year (second line or small table); it is comparable across years.
- A discreet but visible "Provisional" banner on the hub and data screens: "Provisional: X % of candidates read so far (download and AI reading still running)", computed from funnel/meta.
- Shares by country/institution use the papers that have that field as denominator, and say so ("35 % of papers with a country").
- Plain words instead of jargon: categories "Used AWS / Used AWS open data / Received AWS credits" with one-line definitions; "Strict / Broad" becomes a toggle "Only clear cases / Include borderline cases" with a tooltip (borderline = decision relies on a provisional rule). Never show raw codes (U/D/C, edge, sec).
- Method funnel: steps must be consistent (read by AI ≤ AWS in body); use a log scale or step labels with values, not a linear bar that turns everything into slivers. Show mention-only reasons in words.
- Heatmap cells: show n on hover, grey out cells with n < 10.
- Paper page / panel: always show the date read and the AI model, and a confidence badge.
- Performance: load papers.json once and cache (or split per year) for the route-based screens.

## Pass 6: Export, MCP server, small fixes
- Hub card "Countries and institutions": the preview is a **mini world map** (same projection and grey shading as /countries), not bars.
- **Export panel** (navbar "Data" and the Export button): choose dataset (confirmed papers / evidence sentences only / current filtered view from the query string), format (CSV with UTF-8 BOM / JSON), columns (sensible default set + "all fields"); live count; Download button builds the file client-side from papers.json (Blob + object URL; on Vercel this is our own site, downloads are allowed). Footer note: full inventory (all 72,863 candidates, 31 fields) lives in the GitHub repository `data/papers.parquet` / `data/csv/`.
- **MCP server** at `/api/mcp` (Streamable HTTP, stateless, read-only, no auth), implemented with the official TypeScript SDK (`@modelcontextprotocol/sdk`) or Vercel's `mcp-handler`, pinned versions published at least 2 weeks ago. Reads the same data (import or read `public/data/*.json` server-side). Tools:
  - `search_papers({query?, year_from?, year_to?, field?, country?, service?, category?: "used"|"open_data"|"credits", clear_only?: boolean, limit?: <=50})` → id, year, title, venue, categories, services, evidence sentence, paper link, text-read link, date read, confidence, page URL on our site;
  - `get_paper({id})` → all fields of one paper + the same links;
  - `stats({group_by: "year"|"service"|"field"|"country"|"type_of_use"|"institution_type", filters...})` → counts and shares, with the denominator stated; years include the partial-year note;
  - `method()` → definitions of the categories, sources, funnel per year, provisional status, limits, how to cite.
  Every answer carries the evidence sentence and links so an AI's claims stay traceable.
- **Connect MCP panel**: the URL `https://aws-research-footprint.vercel.app/api/mcp` with a copy button, then tabs with ready-to-paste setup: Claude (Settings > Connectors > Add custom connector, paste the URL), Claude Code (`claude mcp add --transport http cloud-footprint <URL>`), Kiro (`.kiro/settings/mcp.json` with `{"mcpServers":{"cloud-footprint":{"url":"<URL>"}}}`), Cursor (`~/.cursor/mcp.json`, same shape). Plus three example questions to ask ("Which genomics papers ran on AWS Batch since 2022?", …).
- Navbar ⌘K on inner screens opens the same search dropdown as the landing (not just a redirect).

## Pass 7: features for AWS (decided 9 Nov, Léo-Paul approved all nine)
Data already exported by `code/export_dashboard.py` (do not change the Python):
- papers.json, per paper: `model` (AI model that read it), `od` (open datasets named in the passages: list of `{name, slug}`, link `https://registry.opendata.aws/<slug>/`; only for open-data papers; empty = not named), `oc` (other cloud providers named in the same AWS passages: "Microsoft Azure", "Google Cloud", "IBM Cloud", "Oracle Cloud", "Alibaba Cloud", "DigitalOcean").
- gold.json: `{status: "pending", note}` now; later `{status: "scored", n, agreement, date, categories: {U|D|C: {precision: [p, low, high], recall: [p, low, high], tp, fp, fn}}}` (Wilson 95 %).
- releases.json: list of data releases `{version, date, method_version, candidates, text_read, confirmed, share_read, gold_set, note}`.

Build (same style, black and white, plain English, reuse the screen shell, filters, hrefTo, charts and paper panel; every chart click goes to /papers with filters; every number states its denominator):
1. **Uncertainty everywhere** (`lib/gold.ts`): while pending, a small line under each screen's takeaway "Accuracy of the AI reading: measured on a human gold set (pending)" linking to /method#accuracy; Method gets an "Accuracy" section (pending state + how it will be measured: 500 papers labelled blind by two people, precision and recall per category with 95 % intervals). When scored: Method shows a table per category (precision, recall, intervals, n, agreement), and /growth gets a toggle "Show estimated range": a light band per year = count x precision_low / recall_high to count x precision_high / recall_low (say "estimated number of papers that really used AWS, given the measured error of the AI reading"). Code both states; test the scored state with a local fake gold.json and do NOT commit the fake.
2. **/credits** screen "AWS credits": papers with category credits: per year (2026 hatched), top fields, top countries (over papers with a country), what they then used (services of credits papers that are also Used AWS), share of credits papers that also report using AWS. Takeaway computed. Hub card added.
3. **/open-data** screen "AWS open data": ranked list of datasets (count, link to the registry page, click = papers using it), share of open-data papers where a dataset is named ("89 of 108 name the dataset"), per-year chart, fields. Filter param `od=<slug>` supported by /papers and the export current view. Hub card added.
4. **/stack** screen "Services used together": co-usage matrix of the 15 most used services (exclude "AWS (service not specified)" and open data), cell = papers using both, hover n, grey n<10, click = /papers with both services; plus the top 10 pairs as a list. Hub card.
5. **GenAI and ML tracker** on /services: a section "Machine learning and generative AI": per year, papers using SageMaker, Bedrock, Rekognition, Comprehend, Textract, Transcribe, Translate, Polly, Lex, Personalize, Forecast, Kendra, Q (whatever is present in svc), small multiples or stacked line, 2026 hatched, note that the year is partial.
6. **Multi-cloud** on /usage: "Other clouds named alongside AWS": share of confirmed papers whose AWS passages also name another provider, per provider and per year. Wording must say: "named in the same passages", and "this is not a market share: we only collected papers that mention AWS".
7. **Cite this dataset**: a "Cite" button in the footer and on /method: modal/side panel with APA-style text and BibTeX (title "Research Cloud Footprint: research papers that used AWS, 2016-2026", authors "Albert School Group 2 (Kerrinckx, L.-P.; ...)", leave others as "Group 2 team", version = latest release version, date, URL of the site, GitHub repo URL https://github.com/albert-school-aws-bdd/group-02), copy buttons.
8. **/releases** page (linked from Method and footer): table of releases.json (version, date, candidates, full texts read, confirmed, gold set, note), newest first, and the current version shown in the footer ("Data v0.1 · 9 Nov 2026").
9. **Download chart as PNG / SVG** on every main chart: small "Download" control in the chart's corner; SVG = serialize the chart SVG with inline computed styles and white-on-black colours preserved, PNG = draw it on a canvas at 2x; filename `cloud-footprint-<screen>-<date>.png`; include the chart title and the source line "Source: Research Cloud Footprint, data v0.1, <date>" in the image. For the world map too.
MCP: add `od` and `oc` to get_paper, `open_dataset` (slug or name) filter to search_papers, group_by "open_dataset" and "other_cloud" to stats; method() mentions gold status and data version.
Navbar/hub: hub now has cards for Credits, Open data, Services used together (keep the grid tidy); palette (Cmd K) gets open datasets as filters.

## Pass 8: tools and polish (decided 9 Nov, approved by Léo-Paul)
Do the items in this order (8.7 last, it touches every screen). Keep the existing design and components.

8.1 **Check a paper** (`/check`, nav + hub + landing button "Check a paper"). Two inputs: paste a DOI / OpenAlex id / doi.org or openalex.org link, or drop a PDF.
- Lookup first: `public/data/candidates.json` (lazy-loaded only on this page; rows `[openalex id without "W", doi lowercase or "", year, code]`, `legend` gives the meaning of each code). Confirmed (C) -> show the paper card from papers.json (category, evidence sentence, link to its page). Other codes -> say plainly what we know ("We read it: AWS is only mentioned, so it is not counted", "Not read yet"...). Not a candidate -> "Not in our 72,863 candidates (our search only collects papers whose text mentions AWS, 2016-2026)".
- PDF: parse in the browser with pdfjs-dist (allowed dependency; worker served locally, no CDN). The file never leaves the computer: say so under the drop zone. Find AWS terms with the same patterns as `code/extract_mentions.py` (port its AWS regex, false friends, section detection, ±350-character windows, `rules_class`); show each passage with the term highlighted, its section (body, references...), and the rules verdict with its reason. Label the verdict "Preview by our keyword rules, not the AI reading: the AI reading and the human gold set decide what we count". Show the number of pages and of passages. Handle scanned PDFs (no text) with a clear message.
- Optional nice touch: after a PDF check, if the PDF text contains a DOI, also run the lookup.

8.2 **Search in plain language** (palette Cmd K and the landing search): parse the query into filters with our own vocabulary, no AI: years ("since 2022", "2019-2021", "in 2024", "before 2020"), services (all svc names, plus common short forms: "Batch", "S3", "EC2", "Lambda", "SageMaker"...), fields (domain/field/subfield names, plus a small synonym list: genomics/genetics/bioinformatics -> the matching fields, climate, astronomy, neuroscience, machine learning...), countries (names, adjectives "French", "Spanish", codes), category words (credits, open data, used), open datasets. Show the parsed filters as chips under the box before going ("Genetics · AWS Batch · 2022-2026"), Enter = go to /papers with them; leftover words become the text query. Unit-test the parser on 15 example queries (a small test script run with node is enough).

8.3 **"Why this number?" everywhere**: hovering (or focusing, or long-press on phone) any bar, heatmap cell, map country, matrix cell or KPI shows a small card with 2-3 real evidence sentences of matching papers (term highlighted, title, year) that rotate every 3 s, plus "See all N papers". Same filters as the click. Reuse one component everywhere. Respect reduced motion (no rotation).

8.4 **Share a view**: on /papers and every screen with active filters, a slim white bar appears: "Interesting view? Share it" with a button: copies the URL (the filters are already in the URL) and uses the native share sheet on phone. Rich link previews: Open Graph image per screen and per filtered view via `next/og` (ImageResponse) at `/api/og?...` with the headline number, the filters in words and a mini chart, black and white, plus og:title/og:description in metadata. Check a preview renders (curl the image).

8.5 **Compare** (`/compare`): pick two of the same kind (two fields, two countries, two services, or two year ranges); mirrored panels with the same charts (papers per year, share used/open data/credits, top services, top countries or fields), shared scales, each number with its denominator, a computed one-line takeaway; clicks go to /papers. Entry points: hub card, and a "Compare with..." action on filter chips.

8.6 **60-second guided tour**: button "Take the 60-second tour" on the landing (under the main buttons) and in the navbar menu; also offered once on first visit (small toast, dismissible, remembered in localStorage with try/catch). 6-8 steps that move through real screens with a spotlight and a caption each, numbers computed from data (never hard-coded), Next/Back/Esc, progress dots, keyboard accessible; ends on "Check a paper" and "Connect MCP".

8.7 **Language switcher**: top right of the navbar: EN (default), FR, ES, IT. All interface text translated (navigation, headings, labels, takeaways, tooltips, panels, tour, MCP panel, check page, method page). Data stays as it is (titles and evidence sentences are verbatim and never translated: say so once in the Method page). Store the choice in localStorage (try/catch) and `?lang=` in the URL; set `<html lang>`. Use a simple dictionary in `lib/i18n/` with typed keys; numbers and dates formatted per locale. French must be impeccable (accents, typography: non-breaking space before : ; ? !, « » quotes). Check that no screen overflows in any language at 390 px.

## OPEN points
- Exact title wording.
- Domain name (default `*.vercel.app`).

## Build log
- 9 Nov: deployed with the Vercel CLI to https://aws-research-footprint.vercel.app (no Git auto-deploy on the free plan: redeploy with `npx vercel --prod` from dashboard/).
- 9 Nov: landing changed to a pinned two-stage scroll reveal.
- 9 Nov: spec written. Data export ready (`code/export_dashboard.py`). No site code yet.
- 9 Nov 2026: pass 1, landing built (pinned two-stage scroll, paper-page background, border-beam search bar with lazy papers.json title search and Cmd/Ctrl K, Explore/Export/Connect MCP buttons, empty side panels with Esc, reduced-motion stacking, footer; Explore is a placeholder; Export and MCP panel contents, Explore story, MCP server, command palette left). Note: papers.json contains bare NaN (invalid JSON), handled by replacing :NaN with :null on read; export script should be fixed.
- 9 Nov 2026: pass 2, landing: centred layout, aligned 4 key figures (label "years, 2016-2026"), PDF-page background (4 rows, ~23 % opacity, vignette), fixed navbar (wordmark, links, search, Saved with localStorage panel, Connect MCP; phone menu sheet), stage 2 extras (search chips, live typed evidence with Save, mini curve, top-6 services strip); search now matches title, evidence, services, field, country, year; NaN workaround removed. Export/MCP panels still empty, Explore still placeholder.
- 9 Nov 2026: pass 4, Explore built (8 sections: growth, services, fields, countries and institutions with d3-geo world map, usage, credits and funding, method and coverage, paper explorer + paper side panel; sticky filter bar mirrored in the hash as `#f=y.2019-2024~fl.X~c.X~s.X~k.U~m.s`; every bar/cell/country/point filters the explorer; shared Saved store in lib/saved.ts; d3-geo 3.1.1, d3-scale 4.0.2, d3-shape 3.2.0, d3-array 3.2.4, topojson-client 3.1.0, world-atlas 2.0.2). Not done: Export and Connect MCP panel contents, MCP server, gold-set numbers (card says coming Wednesday), country dots limited to a small lookup of micro-states.
- 9 Nov 2026: pass 5, separate screens + honest numbers. Landing unchanged; hub after stage 2 (4 tiles, 7 cards with computed takeaway and monochrome preview, wide Browse card, Provisional banner, computed at build); routes /growth /services /fields /countries /usage /funding /method /papers and /papers/[id] (static, all ids) under app/(screens) with a shared shell (← All sections, title, Filters control with chips and reset, filters in the query string carried by every internal link via hrefTo, chart clicks go to /papers, paper side panel via ?p= so browser back closes it); papers.json cached once at module level; 2026 hatched and labelled "2026 (to Nov)"; confirmed ÷ full texts read rate line on /growth; country/institution shares over papers with the field; plain-words categories, Only clear cases / Include borderline cases toggle with tooltip; Method log-scale funnel and year table with rate; heatmap n on hover and grey for n<10; paper page/panel with date read, confidence badge, AI model (omitted: no model field in papers.json yet). Not done: Export and MCP panel contents, MCP server, gold set, navbar search on screens opens /papers (no palette), Method hides top-10 list.
- 9 Nov 2026: pass 6, export + MCP + small fixes. Hub "Countries and institutions" card now shows a mini world map (shared projection and grey scale in lib/worldgeo.ts, also used by /countries). Export panel (navbar Data, landing Export button, Export button in the screen filter bar): dataset confirmed / evidence sentences / current filtered view (read from the query string), CSV with UTF-8 BOM or JSON, default columns or all 34 fields, live count, client-side Blob download. Connect MCP panel: URL with copy, tabs Claude / Claude Code / Kiro / Cursor, example questions. MCP server at /api/mcp (`@modelcontextprotocol/sdk` 1.32.2, `zod` 4.6.7; stateless Streamable HTTP, JSON responses, CORS for GET/POST/OPTIONS, GET and DELETE answer 405; dynamic route, traced files limited to papers/funnel/meta.json via outputFileTracingIncludes); tools search_papers, get_paper, stats, method in lib/mcp-tools.ts. Cmd/Ctrl K on inner screens opens a command palette (papers plus service/field/country filters). Not done: landing search bar still opens external links only (no filter rows), AI model still absent from the data, the Export default columns are not remembered between visits.
- 9 Nov 2026: pass 7, features for AWS. Built: (1) lib/gold.ts, accuracy line under every takeaway (pending/scored), Method "Accuracy" section (pending plan; scored table with precision, recall, 95 % ranges, right/wrong/missed), /growth "Show estimated range" band (count x precision low / recall high to count x precision high / recall low, per category), both states tested with a local fake gold.json (not committed; scored values accepted as fractions or percentages); (2) /credits; (3) /open-data with `od=<slug>` filter (also `s2` second service and `oc` other cloud filters, chips, export current view, new export columns); (4) /stack (15x15 co-usage matrix, top 10 pairs, click = /papers with both services); (5) ML and generative AI small multiples on /services (exact service names SageMaker, Bedrock, Rekognition, Comprehend, Textract, Transcribe, Translate, Polly, Lex, Personalize, Forecast, Kendra, Q; variants such as "SageMaker Ground Truth" are not merged); (6) "Other clouds named alongside AWS" on /usage (by provider and per year, with the not-a-market-share wording); (7) Cite panel (footer and Method; APA and BibTeX, version from the latest release); (8) /releases and "Data v0.1 · 9 Nov 2026" in the footer of every page; (9) PNG and SVG download on every main chart including the world map (hand-built: cloned DOM with inlined computed styles in a self-contained SVG with embedded fonts, PNG at 2x on a canvas; image carries chart title, active filters and the source line; file name cloud-footprint-<screen>-<chart>-<date>). Hub has 10 cards; palette finds open datasets. MCP: open_dataset filter, group_by open_dataset and other_cloud, open_datasets and other_clouds_named_in_same_passages on papers, method() gives data version and gold status. Heatmaps now mark the partial year. Also fixed phone overflow of the filter bar buttons. Not done / notes: SVG downloads are foreignObject-based (open in browsers, not in Illustrator); no `other_cloud` filter in the MCP search; the Cite author line uses the spelling Kerrinckx (as in the repo) and "Group 2 team" for the others.

- Pass 8 (tools and polish), all seven items built: (8.1) /check: DOI or OpenAlex id lookup against the 72,863 candidates (status, evidence, link), and in-browser PDF check (pdfjs-dist 6.4.299, worker served from /public, nothing uploaded) with the Python AWS rules ported to TypeScript (lib/awsrules.ts: patterns, false friends, section zones, windows, rules class); the verdict is labelled a keyword-rule preview, not the AI reading. (8.2) plain-language search in the palette and search bar (lib/nlquery.ts, chips shown before applying; parser test scripts/test-nlquery.ts, 19/19). (8.3) "Why this number?" hover card on charts and hub tiles, built from a dry run of the click so it lists the papers the click would open. (8.4) share bar (copy link or native share, adds lang) and per-view OG images via /api/og (next/og) plus generateMetadata on every screen, which is why the screens are now dynamic (ƒ). (8.5) /compare: two fields, countries, services or year ranges side by side with shared scales; "Compare with…" on chips. (8.6) 60-second tour (8 steps, keyboard, reduced motion, first-visit toast), numbers computed from the data. (8.7) EN/FR/ES/IT switcher (?lang= then localStorage, html lang set, French typography with NBSP/NNBSP, locale-aware numbers and dates). Translated: nav, landing, hub, search, palette, panels (Saved, Share), footer, Check, Compare, Tour, paper panel and list, chart titles and static notes, takeaways, chart download. Not done or doubtful: Method page, Export, MCP and Cite panels, releases, interpolated chart notes, chart tooltips and aria strings, the hover card headline and the Story2/3 inner labels stay English; evidence sentences, titles and data labels (field, country, "use/how" values) are never translated by design; the plain-language search parser and its chips are English only; /api/og images and the MCP tools stay English; a brief English flash appears before the language swap on load; SVG downloads are still foreignObject-based; the tour and OG limits are those of a static spotlight and a 1200x630 card; parser limits: no negation, no OR, one value per filter. Tested: tsc clean, npm run build, curl 200 on every route plus /api/og and /api/mcp tools/call search_papers, Playwright PDF and DOI test, no horizontal overflow at 390 and 1440 in all four languages on all routes.
