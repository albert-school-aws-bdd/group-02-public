"use client";

import { useCallback, useMemo } from "react";
import WhyLayer from "./WhyCard";
import { emptyFilters, toParams } from "@/lib/explore";
import type { Patch } from "@/lib/why";

/** The hover card for the key facts of the hub (same card as on the screens). */
export default function HubWhy({ y0, y1 }: { y0: number; y1: number }) {
  const base = useMemo(() => emptyFilters(y0, y1), [y0, y1]);
  const href = useCallback(
    (patch: Patch) => {
      const qs = toParams({ ...base, ...patch, x: { ...base.x, ...(patch.x || {}) } }, y0, y1).toString();
      return `/papers${qs ? `?${qs}` : ""}`;
    },
    [base, y0, y1],
  );
  return <WhyLayer scope=".hub" base={base} href={href} />;
}
