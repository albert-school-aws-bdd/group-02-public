import type { Metadata } from "next";
import { OpportunitiesScreen } from "@/components/screens/Opportunities";
import { getOpportunities } from "@/lib/data";

export const metadata: Metadata = {
  title: "Opportunities for AWS · Cloud Footprint",
  description: "Where research use of AWS is low, growing or one step from converting: fields, countries, institutions, credits, generative AI, new services, open data and prospects.",
};

export default function Page() {
  return <OpportunitiesScreen o={getOpportunities()} />;
}
