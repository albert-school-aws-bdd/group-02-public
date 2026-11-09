import Landing from "@/components/Landing";
import Explore from "@/components/Explore";
import { getExploreData, getLandingData } from "@/lib/data";

export default function Page() {
  const d = getLandingData();
  const ex = getExploreData();
  return (
    <>
      <main>
        <Landing figures={d.figures} bg={d.bg} live={d.live} perYear={d.perYear} y0={d.y0} services={d.services} total={d.total} candidates={d.candidates} />
        <Explore funnel={ex.funnel} meta={ex.meta} />
      </main>
      <footer className="footer">
        <div className="col">
          Independent student project (Albert School × AWS datathon, Group 2). Not an official AWS publication.
        </div>
      </footer>
    </>
  );
}
