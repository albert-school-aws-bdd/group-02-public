"use client";

import { useEffect } from "react";
import Provisional from "../Provisional";
import Explorer, { TopPapers } from "../explore/Explorer";
import { Geo } from "../explore/Geo";
import { Credits, Method, Usage } from "../explore/Story2";
import { Fields, Growth, Services } from "../explore/Story1";
import type { Ctx } from "../explore/ui";
import { useScreen } from "./Shell";

type Render = (ctx: Ctx, path: string, s: ReturnType<typeof useScreen>) => React.ReactNode;

function Frame({ path, render, banner = true, top = true }: { path: string; render: Render; banner?: boolean; top?: boolean }) {
  const s = useScreen();
  if (!s.papers) {
    return <p className="empty">{s.failed ? "The papers could not be loaded. Reload the page to try again." : "Loading the papers…"}</p>;
  }
  return (
    <>
      {banner ? <Provisional meta={s.meta} /> : null}
      {render(s.ctx, path, s)}
      {top ? <TopPapers ctx={s.ctx} seeAll={s.hrefTo("/papers")} /> : null}
    </>
  );
}

export const GrowthScreen = () => <Frame path="/growth" render={(c, _p, s) => <Growth ctx={c} funnel={s.funnel} />} />;
export const ServicesScreen = () => <Frame path="/services" render={(c) => <Services ctx={c} />} />;
export const FieldsScreen = () => <Frame path="/fields" render={(c) => <Fields ctx={c} />} />;
export const CountriesScreen = () => <Frame path="/countries" render={(c) => <Geo ctx={c} />} />;
export const UsageScreen = () => <Frame path="/usage" render={(c) => <Usage ctx={c} />} />;
export const FundingScreen = () => <Frame path="/funding" render={(c) => <Credits ctx={c} />} />;
export const MethodScreen = () => <Frame path="/method" top={false} render={(c, _p, s) => <Method ctx={c} funnel={s.funnel} meta={s.meta} />} />;

export function PapersScreen() {
  const s = useScreen();
  useEffect(() => {
    if (window.location.hash === "#search" && s.papers) document.getElementById("paper-search")?.focus();
  }, [s.papers]);
  if (!s.papers) return <p className="empty">{s.failed ? "The papers could not be loaded. Reload the page to try again." : "Loading the papers…"}</p>;
  return <Explorer ctx={s.ctx} />;
}
