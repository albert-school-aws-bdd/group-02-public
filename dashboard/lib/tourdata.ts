// Numbers the guided tour needs that are not already a takeaway.
import { pairCounts } from "./takeaways";
import type { Paper } from "./explore";

/** The most common pair of services named in the same paper ("A|B") and its count. */
export function takeStackPair(papers: Paper[]): { pair: string; n: number } | null {
  const top = [...pairCounts(papers).entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return top ? { pair: top[0], n: top[1] } : null;
}
