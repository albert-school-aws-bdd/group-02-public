"use client";

import { useSyncExternalStore } from "react";
import type { SavedPaper } from "@/lib/data";

const KEY = "cf-saved";
const EMPTY: SavedPaper[] = [];
let state: SavedPaper[] | null = null;
const listeners = new Set<() => void>();

function load(): SavedPaper[] {
  if (state) return state;
  let a: SavedPaper[] = [];
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) a = parsed.filter((x) => x && typeof x.id === "string");
  } catch {
    /* storage unavailable: the saved list lives in memory only */
  }
  state = a;
  return a;
}

export function toggleSaved(p: SavedPaper) {
  const cur = load();
  const next = cur.some((x) => x.id === p.id) ? cur.filter((x) => x.id !== p.id) : [...cur, { id: p.id, t: p.t, y: p.y, link: p.link }];
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useSaved(): SavedPaper[] {
  return useSyncExternalStore(subscribe, load, () => EMPTY);
}
