import type { Metadata } from "next";
import { OpenDataScreen } from "@/components/screens/Screens";

export const metadata: Metadata = { title: "AWS open data · Cloud Footprint", description: "Research papers that used datasets from the AWS Registry of Open Data." };

export default function Page() {
  return <OpenDataScreen />;
}
