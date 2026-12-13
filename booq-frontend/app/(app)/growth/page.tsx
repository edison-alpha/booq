import type { Metadata } from "next";
import { Suspense } from "react";
import { GrowthView } from "@/modules/Growth/Growth";

export const metadata: Metadata = { title: "Growth" };

export default function GrowthPage() {
  return (
    <Suspense>
      <GrowthView />
    </Suspense>
  );
}
