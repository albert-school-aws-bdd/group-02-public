import type { Metadata } from "next";
import { GrowthScreen } from "@/components/screens/Screens";

export const metadata: Metadata = { title: "Growth · Cloud Footprint" };

export default function Page() {
  return <GrowthScreen />;
}
