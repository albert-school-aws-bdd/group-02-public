import type { Metadata } from "next";
import { CompareScreen } from "@/components/screens/Compare";
import { spFrom, viewMetadata } from "@/lib/og";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  return viewMetadata("compare", spFrom(await searchParams));
}

export default function Page() {
  return <CompareScreen />;
}
