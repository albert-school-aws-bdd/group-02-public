import type { Metadata } from "next";
import { FieldsScreen } from "@/components/screens/Screens";

export const metadata: Metadata = { title: "Fields · Cloud Footprint" };

export default function Page() {
  return <FieldsScreen />;
}
