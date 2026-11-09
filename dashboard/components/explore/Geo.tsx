"use client";

import { useMemo, useState } from "react";
import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { scalePow } from "d3-scale";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import world from "world-atlas/countries-110m.json";
import { ATLAS_ALIAS, DOT_PLACES, countBy, fmt, plural } from "@/lib/explore";
import { takeCountries } from "@/lib/takeaways";
import { Block, Empty, HBars, Section, type Ctx } from "./ui";

const W = 960;
const H = 500;

type Geom = { name: string; d: string; cx: number; cy: number };

// Built once: country outlines projected with Natural Earth I.
const geo = (() => {
  const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const fc = feature(topo, topo.objects.countries) as FeatureCollection<Geometry, { name: string }>;
  const land = { type: "FeatureCollection", features: fc.features.filter((f) => f.properties.name !== "Antarctica") } as FeatureCollection<Geometry, { name: string }>;
  const projection = geoNaturalEarth1().fitExtent(
    [
      [8, 8],
      [W - 8, H - 8],
    ],
    land,
  );
  const path = geoPath(projection);
  const countries: Geom[] = land.features.map((f: Feature<Geometry, { name: string }>) => {
    const c = path.centroid(f);
    return { name: f.properties.name, d: path(f) || "", cx: c[0], cy: c[1] };
  });
  return {
    countries,
    sphere: path({ type: "Sphere" }) || "",
    grat: path(geoGraticule10()) || "",
    project: (lonlat: [number, number]) => projection(lonlat) as [number, number] | null,
  };
})();

const atlasNames = new Set(geo.countries.map((c) => c.name));
const atlasOf = (our: string) => ATLAS_ALIAS[our] || our;

function WorldMap({ counts, onPick }: { counts: Map<string, number>; onPick: (c: string) => void }) {
  const [hot, setHot] = useState<string | null>(null);
  const byAtlas = useMemo(() => {
    const m = new Map<string, { our: string; n: number }>();
    for (const [our, n] of counts) m.set(atlasOf(our), { our, n });
    return m;
  }, [counts]);
  const top = Math.max(1, ...counts.values());
  const shade = scalePow().exponent(0.4).domain([0, top]).range([84, 255]);
  const grey = (n: number) => {
    const L = Math.round(shade(n));
    return `rgb(${L},${L},${L})`;
  };
  const dots = [...counts.entries()]
    .filter(([our]) => !atlasNames.has(atlasOf(our)) && DOT_PLACES[our])
    .map(([our, n]) => ({ our, n, xy: geo.project(DOT_PLACES[our]) }))
    .filter((d) => d.xy);
  const hotC = hot ? geo.countries.find((c) => c.name === hot) : null;
  const hotInfo = hot ? byAtlas.get(hot) : undefined;
  return (
    <div className="map">
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="World map of first-author countries, shaded by confirmed papers">
        <path d={geo.sphere} className="map-sphere" />
        <path d={geo.grat} className="map-grat" />
        {geo.countries.map((c) => {
          const info = byAtlas.get(c.name);
          if (!info) return <path key={c.name} d={c.d} className="mc mc-0" style={{ ["--d" as string]: `${(c.cx / W) * 900}ms` }} />;
          const tip = `${info.our}: ${plural(info.n, "paper")}. Click to list them.`;
          return (
            <path
              key={c.name}
              d={c.d}
              className="mc mc-n"
              style={{ ["--fill" as string]: grey(info.n), ["--d" as string]: `${(c.cx / W) * 900}ms` }}
              data-tip={tip}
              role="button"
              tabIndex={0}
              aria-label={`${info.our}: ${plural(info.n, "paper")}. Show them in the explorer`}
              onPointerEnter={() => setHot(c.name)}
              onPointerLeave={() => setHot(null)}
              onFocus={() => setHot(c.name)}
              onBlur={() => setHot(null)}
              onClick={() => onPick(info.our)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onPick(info.our);
                }
              }}
            />
          );
        })}
        {hotC && hotInfo ? (
          <g className="mc-hot" pointerEvents="none">
            <path d={hotC.d} />
            <circle cx={hotC.cx} cy={hotC.cy} r="14" className="mc-ring" />
            <circle cx={hotC.cx} cy={hotC.cy} r="3.5" className="mc-dot" />
          </g>
        ) : null}
        {dots.map((d) => (
          <circle
            key={d.our}
            cx={d.xy![0]}
            cy={d.xy![1]}
            r="4.5"
            className="mdot"
            style={{ ["--fill" as string]: grey(d.n) }}
            data-tip={`${d.our}: ${plural(d.n, "paper")}. Click to list them.`}
            role="button"
            tabIndex={0}
            aria-label={`${d.our}: ${plural(d.n, "paper")}. Show them in the explorer`}
            onClick={() => onPick(d.our)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onPick(d.our);
              }
            }}
          />
        ))}
      </svg>
      <div className="map-key" aria-hidden="true">
        <span>1</span>
        <i style={{ background: `linear-gradient(90deg, ${grey(1)}, ${grey(top)})` }} />
        <span>{fmt(top)} papers</span>
      </div>
    </div>
  );
}

export function Geo({ ctx }: { ctx: Ctx }) {
  const { fp, pick } = ctx;
  const ctys = countBy(fp, (p) => p.cty);
  const counts = useMemo(() => new Map(ctys.map((c) => [c.key, c.n])), [ctys]);
  const withCty = fp.length - fp.filter((p) => !p.cty.length).length;
  const noCty = fp.length - withCty;
  const withType = fp.filter((p) => p.instT.length).length;
  const withInst = fp.filter((p) => p.faAff).length;
  const undrawn = ctys.filter((c) => !atlasNames.has(atlasOf(c.key)) && !DOT_PLACES[c.key]);
  const types = countBy(fp, (p) => p.instT);
  const noInst = fp.filter((p) => !p.instT.length).length;
  const insts = countBy(fp, (p) => p.faAff).slice(0, 10);
  return (
    <Section id="countries" takeaway={takeCountries(fp)}>
      {!ctys.length ? (
        <Empty />
      ) : (
        <div className="geo">
          <div className="geo-map">
            <WorldMap counts={counts} onPick={(c) => pick({ cty: c })} />
            <p className="note">
              Country of the first author&rsquo;s affiliation.
              {noCty ? ` ${fmt(noCty)} of ${fmt(fp.length)} papers have no country recorded and are left out of the shares.` : ""}
              {undrawn.length ? ` Not drawn: ${undrawn.map((u) => `${u.key} (${u.n})`).join(", ")}.` : ""}
            </p>
          </div>
          <Block title="Top countries" note={`Share of the ${fmt(withCty)} papers that have a country.`}>
            <HBars rows={ctys.slice(0, 12).map((c) => ({ key: c.key, label: c.key, n: c.n }))} total={withCty} onPick={(k) => pick({ cty: k })} />
          </Block>
        </div>
      )}
      <div className="two geo-lower">
        <Block title="Institution types" note={`Share of the ${fmt(withType)} papers that have an institution type.${noInst ? ` ${fmt(noInst)} have none recorded.` : ""}`}>
          <HBars rows={types.map((c) => ({ key: c.key, label: c.key, n: c.n }))} total={withType} onPick={(k) => pick({ x: { itype: k } })} />
        </Block>
        <Block title="Top institutions" note={`Affiliation of the first author. Share of the ${fmt(withInst)} papers that have one.`}>
          <HBars rows={insts.map((c) => ({ key: c.key, label: c.key, n: c.n }))} total={withInst} onPick={(k) => pick({ x: { inst: k } })} />
        </Block>
      </div>
    </Section>
  );
}
