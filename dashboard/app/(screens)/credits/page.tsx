import type { Metadata } from "next";
import { CreditsScreen } from "@/components/screens/Screens";
import { spFrom, viewMetadata } from "@/lib/og";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  return viewMetadata("credits", spFrom(await searchParams));
}

export default function Page() {
  return <CreditsScreen />;
}
