import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaperPage from "@/components/screens/PaperPage";
import { getPapersRaw } from "@/lib/data";
import { derive } from "@/lib/explore";

// 19,000+ papers: pages are rendered on first visit and then cached (pre-rendering them all weighed 2 GB).
export const dynamicParams = true;
export const revalidate = false;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const r = getPapersRaw().find((p) => String(p.id) === id);
  return { title: r ? `${String(r.t)} · Cloud Footprint` : "Paper · Cloud Footprint" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = getPapersRaw().find((p) => String(p.id) === id);
  if (!r) notFound();
  return <PaperPage paper={derive(r)} />;
}
