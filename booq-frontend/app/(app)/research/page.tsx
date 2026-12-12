import type { Metadata } from "next";
import { ResearchView } from "@/modules/Research/Research";

export const metadata: Metadata = { title: "Research" };

export default function ResearchPage() {
  return <ResearchView />;
}
