import type { Metadata } from "next";
import { Doc } from "@/modules/Projects/Doc";

export const metadata: Metadata = { title: "Doc" };

export default async function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Doc id={id} />;
}
