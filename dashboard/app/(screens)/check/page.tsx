import type { Metadata } from "next";
import { CheckScreen } from "@/components/screens/Check";

export const metadata: Metadata = {
  title: "Check a paper · Cloud Footprint",
  description: "Is a paper in our data? Look it up by DOI or OpenAlex id, or drop a PDF to see where it names AWS. The file stays on your computer.",
};

export default function Page() {
  return <CheckScreen />;
}
