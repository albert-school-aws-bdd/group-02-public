"use client";

import { useEffect } from "react";
import Provisional from "../Provisional";
import Explorer, { TopPapers } from "../explore/Explorer";
import { Geo } from "../explore/Geo";
import { Credits, Method, Usage } from "../explore/Story2";
import { Fields, Growth, Services } from "../explore/Story1";
import { AwsCredits, OpenData, Stack } from "../explore/Story3";
import type { Paper, Filters } from "@/lib/explore";
import type { Ctx } from "../explore/ui";
import { useScreen } from "./Shell";
import { useT } from "@/lib/i18n/react";

type Render = (ctx: Ctx, path: string, s: ReturnType<typeof useScreen>) => React.ReactNode;

type Patch = Partial<Omit<Filters, "x">> & { x?: Record<string, string> };

function Frame({
  path,
  render,
  banner = true,
  top = true,
  scope,
  seeAll,
}: {
  path: string;
  render: Render;
  banner?: boolean;
  top?: boolean;
  /** The papers listed under the chart (default: all that match the filters). */
  scope?: (p: Paper) => boolean;
  seeAll?: Patch;
}) {
  const s = useScreen();
  const t = useT();
  if (!s.papers) {
    return <p className="empty">{s.failed ? t("The papers could not be loaded. Reload the page to try again.") : t("Loading the papers…")}</p>;
  }
  return (
    <>
      {banner ? <Provisional meta={s.meta} /> : null}
      {render(s.ctx, path, s)}
      {top ? <TopPapers ctx={scope ? { ...s.ctx, fp: s.ctx.fp.filter(scope) } : s.ctx} seeAll={s.hrefTo("/papers", seeAll)} /> : null}
    </>
  );
}

export const GrowthScreen = () => <Frame path="/growth" render={(c, _p, s) => <Growth ctx={c} funnel={s.funnel} />} />;
export const ServicesScreen = () => <Frame path="/services" render={(c) => <Services ctx={c} />} />;
export const FieldsScreen = () => <Frame path="/fields" render={(c) => <Fields ctx={c} />} />;
export const CountriesScreen = () => <Frame path="/countries" render={(c) => <Geo ctx={c} />} />;
export const UsageScreen = () => <Frame path="/usage" render={(c) => <Usage ctx={c} />} />;
export const FundingScreen = () => <Frame path="/funding" render={(c) => <Credits ctx={c} />} />;
export const CreditsScreen = () => <Frame path="/credits" scope={(p) => p.cat.includes("C")} seeAll={{ cat: "C" }} render={(c) => <AwsCredits ctx={c} />} />;
export const OpenDataScreen = () => <Frame path="/open-data" scope={(p) => p.cat.includes("D")} seeAll={{ cat: "D" }} render={(c) => <OpenData ctx={c} />} />;
export const StackScreen = () => <Frame path="/stack" render={(c) => <Stack ctx={c} />} />;
export const MethodScreen = () => <Frame path="/method" top={false} render={(c, _p, s) => <Method ctx={c} funnel={s.funnel} meta={s.meta} />} />;

export function PapersScreen() {
  const s = useScreen();
  const t = useT();
  useEffect(() => {
    if (window.location.hash === "#search" && s.papers) document.getElementById("paper-search")?.focus();
  }, [s.papers]);
  if (!s.papers) return <p className="empty">{s.failed ? t("The papers could not be loaded. Reload the page to try again.") : t("Loading the papers…")}</p>;
  return <Explorer ctx={s.ctx} />;
}
