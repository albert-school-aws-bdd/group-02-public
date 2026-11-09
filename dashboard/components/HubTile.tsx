"use client";

import { useT } from "@/lib/i18n/react";
import type { Key, Vars } from "@/lib/i18n";
import type { Patch } from "@/lib/why";

/** One key fact of the hub. With `why`, hovering it shows evidence sentences (same card as on the charts). */
export default function HubTile({ n, lk, sk, sv, mono, why, tv }: { n: string; lk: Key; sk?: Key; sv?: Vars; mono?: boolean; why?: Patch; tv?: Vars }) {
  const t = useT();
  const label = t(lk);
  const sub = sk ? t(sk, sv) : "";
  const extra = why
    ? { "data-why": JSON.stringify(why), "data-tip": t("{name}: {n} confirmed papers.", tv || { name: "", n: n }), tabIndex: 0, role: "group", "aria-label": `${label}: ${n}. ${sub}` }
    : {};
  return (
    <div className="tile" {...extra}>
      <dt>{label}</dt>
      <dd className={mono ? "tile-w" : ""}>{n}</dd>
      <p>{sub}</p>
    </div>
  );
}
