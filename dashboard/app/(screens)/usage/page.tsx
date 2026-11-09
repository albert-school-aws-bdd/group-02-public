import type { Metadata } from "next";
import { UsageScreen } from "@/components/screens/Screens";

export const metadata: Metadata = { title: "What AWS is used for · Cloud Footprint" };

export default function Page() {
  return <UsageScreen />;
}
