import type { Metadata } from "next";
import { ShortDetailView } from "@/components/pipeline/short-detail";

export const metadata: Metadata = { title: "Detail short" };

export default async function ShortPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ShortDetailView id={id} />;
}
