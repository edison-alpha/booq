import type { Metadata } from "next";
import { MemberDetail } from "@/modules/Team/MemberDetail";

export const metadata: Metadata = { title: "Team member" };

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MemberDetail id={id} />;
}
