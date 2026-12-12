import type { Metadata } from "next";
import { JobDetailView } from "@/modules/Jobs/components/job-detail";

export const metadata: Metadata = { title: "Detail job" };

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JobDetailView id={id} />;
}
