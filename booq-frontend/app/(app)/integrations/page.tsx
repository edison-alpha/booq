import type { Metadata } from "next";
import { Suspense } from "react";
import { Integrations } from "@/modules/Integrations/Integrations";

export const metadata: Metadata = { title: "Integrations" };

export default function IntegrationsPage() {
  return (
    <Suspense>
      <Integrations />
    </Suspense>
  );
}
