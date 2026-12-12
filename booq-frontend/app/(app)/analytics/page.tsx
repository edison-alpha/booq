import type { Metadata } from "next";
import { Suspense } from "react";
import { AnalyticsView } from "@/modules/Analytics/Analytics";

export const metadata: Metadata = { title: "Analytics" };

export default function AnalyticsPage() {
  return (
    <Suspense>
      <AnalyticsView />
    </Suspense>
  );
}
