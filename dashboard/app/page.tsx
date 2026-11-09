import Landing from "@/components/Landing";
import { getLandingData } from "@/lib/data";

export default function Page() {
  const d = getLandingData();
  return (
    <>
      <main>
        <Landing figures={d.figures} bg={d.bg} live={d.live} perYear={d.perYear} y0={d.y0} services={d.services} total={d.total} candidates={d.candidates} />
        <section id="explore" className="explore" aria-labelledby="explore-title">
          <div className="col">
            <h2 id="explore-title" className="explore-title">Explore (coming next)</h2>
            <h2 id="method" className="explore-title method-ph">Method (coming next)</h2>
          </div>
        </section>
      </main>
      <footer className="footer">
        <div className="col">
          Independent student project (Albert School × AWS datathon, Group 2). Not an official AWS publication.
        </div>
      </footer>
    </>
  );
}
