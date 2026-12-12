import type { Metadata } from "next";
import { Suspense } from "react";
import { Composer } from "@/modules/Composer/Composer";

export const metadata: Metadata = { title: "Composer" };

export default function ComposerPage() {
  return (
    <Suspense>
      <Composer />
    </Suspense>
  );
}
