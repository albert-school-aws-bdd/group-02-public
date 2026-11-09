"use client";

import type { Chip } from "@/lib/nlquery";
import { useT } from "@/lib/i18n/react";

/** The filters read from a plain-language search, shown under the box before going. */
export default function NlChips({ chips }: { chips: Chip[] }) {
  const t = useT();
  if (!chips.length) return null;
  return (
    <ul className="nl-chips" aria-label={t("Filters read from your search")}>
      {chips.map((c, i) => (
        <li key={`${c.kind}-${i}`} className={c.kind === "text" ? "is-text" : ""}>
          {c.label}
        </li>
      ))}
    </ul>
  );
}
