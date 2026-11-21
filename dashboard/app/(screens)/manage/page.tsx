import type { Metadata } from "next";
import { Suspense } from "react";
import { ManageScreen } from "@/components/screens/Manage";
import { getRefresh } from "@/lib/data";

export const metadata: Metadata = {
  title: "Manage · Cloud Footprint",
  description: "Theme alerts for AWS teams, the weekly data refresh and the tools to plug the data into your own work.",
};

export default function Page() {
  return (
    <Suspense>
      <ManageScreen refresh={getRefresh()} />
    </Suspense>
  );
}
