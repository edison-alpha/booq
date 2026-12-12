import type { Metadata } from "next";
import { ChannelReportView } from "@/modules/Research/ChannelReport";

export const metadata: Metadata = { title: "Laporan channel" };

export default async function ChannelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChannelReportView id={id} />;
}
