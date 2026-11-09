"use client";

import { useT } from "@/lib/i18n/react";
import type { Key, Vars } from "@/lib/i18n";

/** A translated text for server components. */
export default function T({ k, vars }: { k: Key; vars?: Vars }) {
  return <>{useT()(k, vars)}</>;
}
