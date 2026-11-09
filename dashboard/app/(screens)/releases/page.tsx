import type { Metadata } from "next";
import Link from "next/link";
import { getReleases } from "@/lib/data";
import { dateTxt, sortReleases } from "@/lib/gold";
import { fmt } from "@/lib/explore";

export const metadata: Metadata = { title: "Data releases · Cloud Footprint", description: "Every published version of the Cloud Footprint data, newest first." };

const gold = (g: string) => (g === "pending" ? "Pending" : g === "scored" ? "Scored" : g);

export default function Page() {
  const rows = sortReleases(getReleases());
  return (
    <section className="sec is-in">
      <p className="sec-take">
        Every published version of the data, newest first. Counts grow as more full texts are read, so always give the version when you quote a number. <Link href="/method">How the numbers are made</Link>.
      </p>
      <div className="tbl-wrap">
        <table className="tbl tbl-rel">
          <caption className="sr-only">Data releases, newest first</caption>
          <thead>
            <tr>
              <th scope="col">Version</th>
              <th scope="col">Date</th>
              <th scope="col">Candidates</th>
              <th scope="col">Full texts read</th>
              <th scope="col">Confirmed</th>
              <th scope="col">Gold set</th>
              <th scope="col" className="tbl-note">Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.version}>
                <th scope="row">
                  v{r.version}
                  {i === 0 ? <span className="tag tag-U rel-now">Current</span> : null}
                </th>
                <td>{dateTxt(r.date)}</td>
                <td>{fmt(r.candidates)}</td>
                <td>
                  {fmt(r.text_read)}
                  <small> ({(r.share_read * 100).toFixed(1)}% of candidates)</small>
                </td>
                <td>{fmt(r.confirmed)}</td>
                <td>{gold(r.gold_set)}</td>
                <td className="tbl-note">{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">Method version of the latest release: {rows[0]?.method_version}. The gold set is the human check of the AI reading: see <Link href="/method#accuracy">Accuracy</Link>.</p>
    </section>
  );
}
