import type { Metadata } from "next";
import { Jobs } from "@/modules/Jobs/Jobs";

export const metadata: Metadata = { title: "Jobs" };

export default function JobsPage() {
  return <Jobs />;
}
