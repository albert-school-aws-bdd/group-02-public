import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaperPage from "@/components/screens/PaperPage";
import { getPapersRaw } from "@/lib/data";
import { derive } from "@/lib/explore";

export const dynamicParams = false;

export function generateStaticParams() {
  return getPapersRaw().map((p) => ({ id: String(p.id) }));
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
