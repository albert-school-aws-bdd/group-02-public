import Shell from "@/components/screens/Shell";
import { getExploreData } from "@/lib/data";

export default function ScreensLayout({ children }: { children: React.ReactNode }) {
  const { funnel, meta } = getExploreData();
  return (
    <Shell funnel={funnel} meta={meta}>
      {children}
    </Shell>
  );
}
