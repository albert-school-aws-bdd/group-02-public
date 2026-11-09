import type { Metadata } from "next";
import { FundingScreen } from "@/components/screens/Screens";

export const metadata: Metadata = { title: "Credits and funding · Cloud Footprint" };

export default function Page() {
  return <FundingScreen />;
}
