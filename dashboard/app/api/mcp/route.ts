import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { OPP_SECTIONS, filterShape, getPaper, groupKeys, method, opportunities, searchPapers, stats } from "@/lib/mcp-tools";

// Stateless, read-only MCP endpoint (Streamable HTTP, JSON responses). Always dynamic, never prerendered.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS, ...extra } });

const text = (o: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(o) }] });
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

function buildServer() {
  const server = new McpServer(
    { name: "cloud-footprint", version: "1.0.0", title: "Cloud Footprint: research papers that used AWS" },
    {
      instructions:
        "Read-only access to confirmed research papers (2016-2026) that actually used AWS, each with the verbatim evidence sentence, links and the date it was read. Quote the evidence sentence and give the page_url whenever you state a fact. Call method() first for definitions and limits; 2026 is a partial year and the data is provisional.",
    },
  );

  server.registerTool(
    "search_papers",
    {
      title: "Search confirmed papers",
      description:
        "Search the confirmed papers (those that used AWS, its open data, or got its credits). Returns up to 50 papers with id, year, title, venue, categories, services, evidence sentence, paper link, text-read link, date read, confidence and page URL.",
      inputSchema: {
        query: z.string().trim().max(200).optional().describe("Words that must all appear in the title, evidence sentence, venue, authors, field, services or countries."),
        ...filterShape,
        limit: z.number().int().min(1).max(50).optional().describe("Number of papers to return (default 10, max 50)."),
      },
      annotations: READ_ONLY,
    },
    async (a) => text(searchPapers(a)),
  );

  server.registerTool(
    "get_paper",
    {
      title: "Get one paper",
      description: "All fields of one confirmed paper, with the evidence sentence, links, date read, confidence and AI model note. Includes the open datasets named and the other clouds named in the same passages. Use the OpenAlex id returned by search_papers (for example W2105685537).",
      inputSchema: { id: z.string().trim().min(2).max(120).describe("OpenAlex id, e.g. W2105685537 (the https://openalex.org/ prefix is accepted).") },
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const p = getPaper(id);
      return p ? text(p) : { isError: true, content: [{ type: "text" as const, text: `No confirmed paper with id "${id}". Only confirmed papers are served; find ids with search_papers.` }] };
    },
  );

  server.registerTool(
    "stats",
    {
      title: "Count papers by a dimension",
      description:
        "Counts and shares of confirmed papers grouped by year, service, field, country (first author), type_of_use, institution_type, open_dataset (AWS open dataset named) or other_cloud (other provider named in the same AWS passages), with the same filters as search_papers. States the denominator, adds the confirmed-per-full-text rate for years, and one example paper with its evidence sentence for each top row.",
      inputSchema: {
        group_by: z.enum(groupKeys).describe("Dimension to group by."),
        query: z.string().trim().max(200).optional().describe("Optional words that must appear in the paper text fields."),
        ...filterShape,
        limit: z.number().int().min(1).max(50).optional().describe("Max rows (default 25, max 50)."),
      },
      annotations: READ_ONLY,
    },
    async (a) => text(stats(a)),
  );

  server.registerTool(
    "method",
    {
      title: "Method, definitions and limits",
      description: "Definitions of the categories, data version, accuracy of the AI reading (human gold set status), data sources, the funnel per year, provisional status, known limits and how to cite. Read it before interpreting counts.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => text(method()),
  );

  server.registerTool(
    "opportunities",
    {
      title: "Opportunities for AWS",
      description:
        "Where research use of AWS is low, growing or close to converting: penetration per field and country (papers per 10,000 published works), institutions to target and rising ones, credits and what follows them, Amazon Research Award conversion, generative AI on AWS (models named), adoption delay of new services, other clouds named next to AWS, reused open datasets, and prospects (AWS as future work, comparisons, compute limits). Call without a section for the list and a summary.",
      inputSchema: { section: z.enum(OPP_SECTIONS).optional().describe("One section; omit for the list of sections and a summary") },
      annotations: READ_ONLY,
    },
    async (a) => text(opportunities(a.section)),
  );

  return server;
}

export async function POST(req: Request) {
  const server = buildServer();
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  try {
    await server.connect(transport);
    const res = await transport.handleRequest(req);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
    headers.set("Cache-Control", "no-store");
    return new Response(res.body, { status: res.status, headers });
  } catch {
    return json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: null }, 500);
  } finally {
    // enableJsonResponse resolves before here; close frees the per-request server.
    void transport.close().catch(() => undefined);
    void server.close().catch(() => undefined);
  }
}

// Stateless server: there is no session to stream to or delete, so GET and DELETE are 405 (allowed by the spec).
const notAllowed = () =>
  json({ jsonrpc: "2.0", error: { code: -32000, message: "This MCP server is stateless: send JSON-RPC with POST (Accept: application/json, text/event-stream)." }, id: null }, 405, { Allow: "POST, OPTIONS" });
export const GET = notAllowed;
export const DELETE = notAllowed;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
