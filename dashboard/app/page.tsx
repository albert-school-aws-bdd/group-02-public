import Landing from "@/components/Landing";
import Hub from "@/components/Hub";
import Footer from "@/components/Footer";
import { getExploreData, getLandingData, getPapersRaw, getReleases } from "@/lib/data";
import { latestRelease } from "@/lib/gold";
import { derive } from "@/lib/explore";

export default function Page() {
  const d = getLandingData();
  const ex = getExploreData();
  const papers = getPapersRaw().map(derive);
  const release = latestRelease(getReleases());
  return (
    <>
      <main>
        <Landing figures={d.figures} bg={d.bg} live={d.live} perYear={d.perYear} y0={d.y0} services={d.services} total={d.total} candidates={d.candidates} release={release} />
        <Hub papers={papers} funnel={ex.funnel} meta={ex.meta} y0={d.y0} y1={d.y1} />
      </main>
      <Footer release={release} />
    </>
  );
}
