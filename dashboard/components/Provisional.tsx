"use client";

import { useT } from "@/lib/i18n/react";
import { getLocaleTag } from "@/lib/i18n/locale";
import type { Meta } from "@/lib/explore";

export const shareText = (share: number) => {
  const v = share * 100;
  return `${(v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString(getLocaleTag())}%`;
};

/** Discreet banner: counts are a lower bound (papers without an open full text are listed, never guessed). */
export default function Provisional({ meta }: { meta: Meta }) {
  const t = useT();
  return (
    <p className="prov" role="note">
      <b>{t("Lower bound")}</b>
      <span>{t("{p} of candidates have an open full text that we read; the others are listed, never guessed.", { p: shareText(meta.share_read) })}</span>
    </p>
  );
}
