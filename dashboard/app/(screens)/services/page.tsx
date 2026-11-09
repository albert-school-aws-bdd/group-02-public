import type { Metadata } from "next";
import { ServicesScreen } from "@/components/screens/Screens";

export const metadata: Metadata = { title: "Services · Cloud Footprint" };

export default function Page() {
  return <ServicesScreen />;
}
