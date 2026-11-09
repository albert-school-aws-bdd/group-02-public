"use client";

import SidePanel from "./SidePanel";
import ExportPanel from "./ExportPanel";
import McpPanel from "./McpPanel";
import type { SavedPaper } from "@/lib/data";

export type PanelName = null | "export" | "mcp" | "saved";

export default function SitePanels({
  panel,
  onClose,
  saved,
  onToggleSave,
}: {
  panel: PanelName;
  onClose: () => void;
  saved: SavedPaper[];
  onToggleSave: (p: SavedPaper) => void;
}) {
  return (
    <>
      <SidePanel open={panel === "export"} title="Export" label="Export data" onClose={onClose}>
        <ExportPanel open={panel === "export"} />
      </SidePanel>
      <SidePanel open={panel === "mcp"} title="Connect MCP" label="Connect through MCP" onClose={onClose}>
        <McpPanel />
      </SidePanel>
      <SidePanel open={panel === "saved"} title={`Saved (${saved.length})`} label="Saved papers" onClose={onClose}>
        {saved.length === 0 ? (
          <p className="saved-empty">No saved papers yet. Use Save on the evidence sample or on a search result to keep a paper here.</p>
        ) : (
          <ul className="saved-list">
            {saved.map((p) => (
              <li key={p.id} className="saved-item">
                <a href={p.link} target="_blank" rel="noopener noreferrer" className="saved-t">
                  {p.t}
                </a>
                <span className="saved-y">{p.y}</span>
                <button type="button" className="save-btn" onClick={() => onToggleSave(p)} aria-label={`Remove ${p.t} from saved`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </SidePanel>
    </>
  );
}
