"use client";

import { PaperDetail } from "../explore/PaperPanel";
import type { Paper } from "@/lib/explore";

/** Shareable evidence page for one paper. */
export default function PaperPage({ paper }: { paper: Paper }) {
  return (
    <div className="paper-page">
      <PaperDetail paper={paper} asPage />
    </div>
  );
}
