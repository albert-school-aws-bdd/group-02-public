# Live demo script — Léo-Paul (2 minutes)

Website: **aws-research-footprint.vercel.app**. Present it full screen, zoomed to 125 % so the back of the room can read it.

**Before going on stage**
- Open the site in a fresh tab, on the home page, in English (EN top right). Close every other tab.
- In a second tab, open the repository's `.github/workflows/refresh.yml` on GitHub (for the GitHub Actions question).
- Keep the backup screenshots on the desktop in case the Wi-Fi drops.
- Try the paper search once: type "Red Teaming" in the search box and check that *Multi-lingual Multi-turn Automated Red Teaming for LLMs* (2025) comes up.

| Time | Click | Show | Say |
|---|---|---|---|
| 0:00 | Home page (already open) | The wall of real sentences, each from one paper | "Everything we've claimed is one click from its proof. Each line here is a real sentence from a real paper: Bedrock, Mechanical Turk, S3, EC2." |
| 0:10 | **Papers** (top menu) | "32,494 of 32,494 papers" | "Here are all 32,494 papers that actually used AWS." |
| 0:15 | **Filters** → year from 2025 to 2025, **All services** → Amazon Bedrock | The count drops | "One AWS team, say Bedrock, in 2025: two clicks, and this is their list." |
| 0:30 | Click the paper *Multi-lingual Multi-turn Automated Red Teaming for LLMs* | The paper panel | "Here is the proof: the sentence copied word for word from the paper, *target models on Amazon Bedrock*; the link to the open text we read; the date we read it; the confidence; and the model that read it. No sentence, no number." |
| 0:45 | **Share it** | The copied link | "One link, and anyone at AWS lands on exactly this filtered view." Then click **Save** (the counter Saved goes to 1). |
| 0:55 | **Opportunities** (top menu) | The headline cards: Medicine 2.5 vs computer science 50.7; Research Award 10.9 %; credits | "This is where the recommendations come from. Medicine: 2.5 AWS papers per 10,000 works, against 50.7 in computer science." Scroll to **Fields**, click **Medicine**: "And these are the medical papers behind the 2.5." |
| 1:15 | **Method** (top menu) | "Lower bound — 68 % of candidates have an open full text"; the funnel | "The site tells you what it cannot see: 68 % of candidates could be read, the rest are listed, never guessed. 2026 is marked as partial." |
| 1:25 | **Ctrl K**, type "medicine" | The command palette | "Everything is searchable from the keyboard." Then **FR** and back to **EN**: "And it's in four languages." |
| 1:35 | **Manage** (top menu) | Theme alerts; **Automatic refresh** block | "An AWS team picks its themes, Generative AI for instance, and gets the new papers every week, each with its sentence. And here is the automatic refresh: every Monday, a GitHub Actions job runs the same pipeline on the new papers and republishes the site." |
| 1:50 | **Connect MCP** (or **MCP** in the top menu) | The connection panel | "And it's not just for people: Claude or ChatGPT can query this inventory through our MCP server, and every answer still carries the sentence and the link. Thank you." |

**What to say about GitHub Actions (be honest, it's on screen: "Last refresh: Not run yet")**
> "The weekly refresh is a GitHub Actions workflow in our repository: every Monday it finds the papers OpenAlex added, downloads their legal open texts, reads them with the same method and checks, rebuilds the inventory and publishes a new data release. It hasn't run yet: the organisation's free Actions minutes ran out this month, and they reset on 1 December. The first scheduled run is Monday 30 November, or 7 December if the minutes are not back by then. Every step also runs from one command on any laptop, which is how we produced release v0.4."

If they push: show the second tab with `.github/workflows/refresh.yml` (the schedule line `cron` for Mondays and the steps).

**Keep for questions**
- **Check** (top menu): paste a DOI and see whether and how a paper used AWS.
- **Compare**: two fields, countries or services side by side.
- **Data** → Data releases: every version of the data, with its date.
- **Export**: the full table as CSV.

**If something fails**: say "the Wi-Fi is on our side today", switch to the screenshots and keep the same words.
