"use client";

import { useRef, useState } from "react";
import { MCP_NAME, MCP_URL } from "@/lib/site";

export function useCopy() {
  const [id, setId] = useState("");
  const t = useRef<number>(0);
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        /* copy unavailable: the text stays selectable */
      }
      ta.remove();
    }
    setId(key);
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setId(""), 1800);
  };
  return { id, copy };
}

const JSON_CFG = `{
  "mcpServers": {
    "${MCP_NAME}": {
      "url": "${MCP_URL}"
    }
  }
}`;

type Tab = { id: string; label: string; steps: React.ReactNode; code?: { text: string; file?: string } };
const TABS: Tab[] = [
  {
    id: "claude",
    label: "Claude",
    steps: (
      <ol className="steps">
        <li>Open <b>Settings</b>, then <b>Connectors</b>, and choose <b>Add custom connector</b>.</li>
        <li>Name it Cloud Footprint, paste the URL above and click <b>Add</b>. Leave the advanced settings empty: there is no login.</li>
        <li>Click <b>Connect</b> next to Cloud Footprint. This is needed once per person, even when an organisation admin has already added the connector. Without it, Claude reports that the connector &ldquo;needs authentication&rdquo;.</li>
        <li>Start a <b>new conversation</b>: connectors load when a chat starts. If needed, switch Cloud Footprint on in the tools menu of the chat box.</li>
        <li>Ask your question and name the connector, e.g. &ldquo;use Cloud Footprint&rdquo;.</li>
      </ol>
    ),
  },
  {
    id: "chatgpt",
    label: "ChatGPT",
    steps: (
      <ol className="steps">
        <li>Paid plan needed (Plus, Pro, Business, Enterprise or Edu). On a work account, an admin may have to allow custom connectors first.</li>
        <li>Open <b>Settings</b>, then <b>Apps &amp; Connectors</b>, then <b>Advanced settings</b>, and turn on <b>Developer mode</b>.</li>
        <li>Back in <b>Apps &amp; Connectors</b>, choose <b>Create</b>. Name: Cloud Footprint. URL: the one above. Authentication: <b>None</b>. Tick the confirmation box and click <b>Create</b>.</li>
        <li>In a <b>new chat</b>, open the <b>+</b> menu, choose <b>Developer mode</b> and select Cloud Footprint.</li>
        <li>Ask your question and name the connector. Menu names change often: if one has moved, check OpenAI&rsquo;s help centre.</li>
      </ol>
    ),
  },
  {
    id: "code",
    label: "Claude Code",
    steps: <p className="exp-note">Run this in a terminal.</p>,
    code: { text: `claude mcp add --transport http ${MCP_NAME} ${MCP_URL}` },
  },
  {
    id: "kiro",
    label: "Kiro",
    steps: <p className="exp-note">Add this to <code>.kiro/settings/mcp.json</code> in your workspace, then restart the server from the MCP panel.</p>,
    code: { text: JSON_CFG, file: ".kiro/settings/mcp.json" },
  },
  {
    id: "cursor",
    label: "Cursor",
    steps: <p className="exp-note">Add this to <code>~/.cursor/mcp.json</code> (or <code>.cursor/mcp.json</code> in a project) and reload Cursor.</p>,
    code: { text: JSON_CFG, file: "~/.cursor/mcp.json" },
  },
  {
    id: "other",
    label: "Other",
    steps: (
      <ol className="steps">
        <li>Any assistant that accepts a <b>remote MCP server</b> works (Le Chat, VS Code, Windsurf, Zed&hellip;). Look for &ldquo;connectors&rdquo;, &ldquo;MCP servers&rdquo; or &ldquo;tools&rdquo; in its settings.</li>
        <li>Give it the URL above. Transport: <b>Streamable HTTP</b>. Authentication: <b>none</b>.</li>
        <li>If it asks for a config file, use the JSON below. Then start a new chat so the tools load.</li>
        <li>Assistants without MCP (free ChatGPT, Gemini&hellip;) cannot connect: use <b>Export</b> and attach the file instead.</li>
      </ol>
    ),
    code: { text: JSON_CFG, file: "mcp.json" },
  },
];

const EXAMPLES = [
  "Which genomics papers ran on AWS Batch since 2022?",
  "Show the evidence sentence for the most recent Bedrock papers.",
  "How many confirmed papers per year, and what share of full texts read is that?",
];

export default function McpPanel() {
  const [tab, setTab] = useState("claude");
  const { id, copy } = useCopy();
  const cur = TABS.find((t) => t.id === tab) || TABS[0];
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : -1;
    if (n < 0) return;
    e.preventDefault();
    const next = TABS[(n + TABS.length) % TABS.length];
    setTab(next.id);
    document.getElementById(`mcp-tab-${next.id}`)?.focus();
  };

  return (
    <div className="mcp">
      <p className="mcp-lede">Ask any AI assistant about these papers. Answers carry the evidence sentence and the links, so every claim stays traceable. Read-only, no login.</p>
      <div className="urlbox">
        <code className="url" tabIndex={0} aria-label="MCP server URL">{MCP_URL}</code>
        <button type="button" className="btn-s" onClick={() => copy("url", MCP_URL)}>
          {id === "url" ? "Copied" : "Copy"}
        </button>
      </div>

      <div className="tabs" role="tablist" aria-label="Where to connect">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            id={`mcp-tab-${t.id}`}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            aria-controls={`mcp-pane-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id={`mcp-pane-${cur.id}`} role="tabpanel" aria-labelledby={`mcp-tab-${cur.id}`} className="pane">
        {cur.steps}
        {cur.code && (
          <div className="code">
            <div className="code-bar">
              <span>{cur.code.file ?? "Terminal"}</span>
              <button type="button" className="btn-s" onClick={() => copy(cur.id, cur.code!.text)}>
                {id === cur.id ? "Copied" : "Copy"}
              </button>
            </div>
            <pre tabIndex={0}>{cur.code.text}</pre>
          </div>
        )}
      </div>

      <h3 className="mcp-h">Try asking</h3>
      <ul className="ask">
        {EXAMPLES.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ul>
      <p className="exp-note">Five tools: <code>search_papers</code>, <code>get_paper</code>, <code>stats</code>, <code>method</code>, <code>opportunities</code>.</p>
    </div>
  );
}
