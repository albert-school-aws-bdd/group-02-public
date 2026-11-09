import Shell from "@/components/screens/Shell";
import { getExploreData, getGold, getReleases } from "@/lib/data";

export default function ScreensLayout({ children }: { children: React.ReactNode }) {
  const { funnel, meta } = getExploreData();
  return (
    <Shell funnel={funnel} meta={meta} gold={getGold()} releases={getReleases()}>
      {children}
    </Shell>
  );
}
