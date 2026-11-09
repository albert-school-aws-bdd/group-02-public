import type { Metadata } from "next";
import { CreditsScreen } from "@/components/screens/Screens";

export const metadata: Metadata = { title: "AWS credits · Cloud Footprint", description: "Research papers that thank AWS for credits or support." };

export default function Page() {
  return <CreditsScreen />;
}
