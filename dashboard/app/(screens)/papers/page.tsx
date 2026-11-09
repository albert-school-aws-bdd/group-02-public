import type { Metadata } from "next";
import { PapersScreen } from "@/components/screens/Screens";

export const metadata: Metadata = { title: "Papers · Cloud Footprint" };

export default function Page() {
  return <PapersScreen />;
}
