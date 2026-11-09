import type { Metadata } from "next";
import { StackScreen } from "@/components/screens/Screens";
import { spFrom, viewMetadata } from "@/lib/og";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  return viewMetadata("stack", spFrom(await searchParams));
}

export default function Page() {
  return <StackScreen />;
}
