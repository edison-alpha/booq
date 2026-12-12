import type { Metadata } from "next";
import { Suspense } from "react";
import { Pipeline } from "@/modules/Pipeline/Pipeline";

export const metadata: Metadata = { title: "Content Pipeline" };

export default function PipelinePage() {
  return (
    <Suspense>
      <Pipeline />
    </Suspense>
  );
}
