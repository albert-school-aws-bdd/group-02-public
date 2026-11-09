import type { Chip } from "@/lib/nlquery";

/** The filters read from a plain-language search, shown under the box before going. */
export default function NlChips({ chips }: { chips: Chip[] }) {
  if (!chips.length) return null;
  return (
    <ul className="nl-chips" aria-label="Filters read from your search">
      {chips.map((c, i) => (
        <li key={`${c.kind}-${i}`} className={c.kind === "text" ? "is-text" : ""}>
          {c.label}
        </li>
      ))}
    </ul>
  );
}
