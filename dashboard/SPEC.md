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
4. **Countries and institutions**: first-author countries (world map or ranked bars), institution types, top institutions.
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

## OPEN points
- Exact title wording.
- Map vs ranked bars for countries.
- Domain name (default `*.vercel.app`).

## Build log
- 9 Nov: deployed with the Vercel CLI to https://aws-research-footprint.vercel.app (no Git auto-deploy on the free plan: redeploy with `npx vercel --prod` from dashboard/).
- 9 Nov: landing changed to a pinned two-stage scroll reveal.
- 9 Nov: spec written. Data export ready (`code/export_dashboard.py`). No site code yet.
- 9 Nov 2026: pass 1, landing built (pinned two-stage scroll, paper-page background, border-beam search bar with lazy papers.json title search and Cmd/Ctrl K, Explore/Export/Connect MCP buttons, empty side panels with Esc, reduced-motion stacking, footer; Explore is a placeholder; Export and MCP panel contents, Explore story, MCP server, command palette left). Note: papers.json contains bare NaN (invalid JSON), handled by replacing :NaN with :null on read; export script should be fixed.
