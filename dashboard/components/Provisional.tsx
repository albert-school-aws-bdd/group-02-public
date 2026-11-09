import type { Meta } from "@/lib/explore";

export const shareText = (share: number) => {
  const v = share * 100;
  return `${v < 10 ? v.toFixed(1) : Math.round(v)}%`;
};

/** Discreet banner: the numbers are provisional while downloading and AI reading continue. */
export default function Provisional({ meta }: { meta: Meta }) {
  return (
    <p className="prov" role="note">
      <b>Provisional</b>
      <span>
        {shareText(meta.share_read)} of candidates read so far (download and AI reading still running). Counts will rise.
      </span>
    </p>
  );
}
