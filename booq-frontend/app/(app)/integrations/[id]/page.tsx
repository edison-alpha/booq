import type { Metadata } from "next";
import { IntegrationDetail } from "@/modules/Integrations/Integrations";

export const metadata: Metadata = { title: "Integration" };

export default async function IntegrationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <IntegrationDetail id={decodeURIComponent(id)} />;
}
