import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { scalePow } from "d3-scale";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import world from "world-atlas/countries-110m.json";
import { ATLAS_ALIAS } from "./explore";

export const W = 960;
export const H = 500;

export type Geom = { name: string; d: string; cx: number; cy: number };

// Built once: country outlines projected with Natural Earth I.
export const geo = (() => {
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


export const atlasNames = new Set(geo.countries.map((c) => c.name));
export const atlasOf = (our: string) => ATLAS_ALIAS[our] || our;

/** Grey level for a country with n papers, given the top count (same scale on /countries and the hub). */
export function greyScale(top: number) {
  const shade = scalePow().exponent(0.4).domain([0, top]).range([84, 255]);
  return (n: number) => {
    const L = Math.round(shade(n));
    return `rgb(${L},${L},${L})`;
  };
}
