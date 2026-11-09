import type { Metadata } from "next";
import { StackScreen } from "@/components/screens/Screens";

export const metadata: Metadata = { title: "Services used together · Cloud Footprint", description: "Which AWS services research papers name together." };

export default function Page() {
  return <StackScreen />;
}
