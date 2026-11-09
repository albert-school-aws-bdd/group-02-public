"use client";

import SidePanel from "./SidePanel";
import ExportPanel from "./ExportPanel";
import McpPanel from "./McpPanel";
import CitePanel from "./CitePanel";
import type { Release } from "@/lib/gold";
import type { SavedPaper } from "@/lib/data";
import { useT } from "@/lib/i18n/react";

export type PanelName = null | "export" | "mcp" | "saved" | "cite";

export default function SitePanels({
  panel,
  onClose,
  saved,
  onToggleSave,
  release,
}: {
  panel: PanelName;
  onClose: () => void;
  saved: SavedPaper[];
  onToggleSave: (p: SavedPaper) => void;
  release: Release;
}) {
  const t = useT();
  return (
    <>
      <SidePanel open={panel === "export"} title={t("Export")} label={t("Export data")} onClose={onClose}>
        <ExportPanel open={panel === "export"} />
      </SidePanel>
      <SidePanel open={panel === "mcp"} title={t("Connect MCP")} label={t("Connect through MCP")} onClose={onClose}>
        <McpPanel />
      </SidePanel>
      <SidePanel open={panel === "cite"} title={t("Cite this dataset")} label={t("Cite this dataset")} onClose={onClose}>
        <CitePanel release={release} />
      </SidePanel>
      <SidePanel open={panel === "saved"} title={t("Saved ({n})", { n: saved.length })} label={t("Saved papers")} onClose={onClose}>
        {saved.length === 0 ? (
          <p className="saved-empty">{t("No saved papers yet. Use Save on the evidence sample or on a search result to keep a paper here.")}</p>
        ) : (
          <ul className="saved-list">
            {saved.map((p) => (
              <li key={p.id} className="saved-item">
                <a href={p.link} target="_blank" rel="noopener noreferrer" className="saved-t">
                  {p.t}
                </a>
                <span className="saved-y">{p.y}</span>
                <button type="button" className="save-btn" onClick={() => onToggleSave(p)} aria-label={t("Remove {title} from saved", { title: p.t })}>
                  {t("Remove")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </SidePanel>
    </>
  );
}
