import Landing from "@/components/Landing";
import Hub from "@/components/Hub";
import { getExploreData, getLandingData, getPapersRaw } from "@/lib/data";
import { derive } from "@/lib/explore";

export default function Page() {
  const d = getLandingData();
  const ex = getExploreData();
  const papers = getPapersRaw().map(derive);
  return (
    <>
      <main>
        <Landing figures={d.figures} bg={d.bg} live={d.live} perYear={d.perYear} y0={d.y0} services={d.services} total={d.total} candidates={d.candidates} />
        <Hub papers={papers} funnel={ex.funnel} meta={ex.meta} y0={d.y0} y1={d.y1} />
      </main>
      <footer className="footer">
        <div className="col">
          Independent student project (Albert School × AWS datathon, Group 2). Not an official AWS publication.
        </div>
      </footer>
    </>
  );
}
