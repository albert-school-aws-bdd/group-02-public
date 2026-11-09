import type { Metadata } from "next";
import { MethodScreen } from "@/components/screens/Screens";

export const metadata: Metadata = { title: "Method and coverage · Cloud Footprint" };

export default function Page() {
  return <MethodScreen />;
}
