"use client";

import { useT } from "@/lib/i18n/react";
import { getLocaleTag } from "@/lib/i18n/locale";
import type { Meta } from "@/lib/explore";

export const shareText = (share: number) => {
  const v = share * 100;
  return `${(v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString(getLocaleTag())}%`;
};

/** Discreet banner: the numbers are provisional while downloading and AI reading continue. */
export default function Provisional({ meta }: { meta: Meta }) {
  const t = useT();
  return (
    <p className="prov" role="note">
      <b>{t("Provisional")}</b>
      <span>{t("{p} of candidates read so far (download and AI reading still running). Counts will rise.", { p: shareText(meta.share_read) })}</span>
    </p>
  );
}
