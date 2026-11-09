"use client";

import { derive, type Paper } from "./explore";

// papers.json is fetched once per page load and shared by every screen (module-level cache).
let cache: Promise<Paper[]> | null = null;
let value: Paper[] | null = null;

export const cachedPapers = () => value;

export function loadPapers(): Promise<Paper[]> {
  if (!cache) {
    cache = fetch("/data/papers.json")
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<Record<string, unknown>[]>;
      })
      .then((a) => {
        value = a.map(derive);
        return value;
      })
      .catch((e) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}
