import type { Metadata } from "next";
import { MethodScreen } from "@/components/screens/Screens";
import { spFrom, viewMetadata } from "@/lib/og";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  return viewMetadata("method", spFrom(await searchParams));
}

export default function Page() {
  return <MethodScreen />;
}
