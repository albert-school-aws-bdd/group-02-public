import type { Metadata } from "next";
import { CountriesScreen } from "@/components/screens/Screens";

export const metadata: Metadata = { title: "Countries and institutions · Cloud Footprint" };

export default function Page() {
  return <CountriesScreen />;
}
