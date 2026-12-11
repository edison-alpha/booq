import type { Metadata } from "next";
import { Suspense } from "react";
import { Composer } from "@/components/composer/composer";

export const metadata: Metadata = { title: "Composer" };

export default function ComposerPage() {
  return (
    <Suspense>
      <Composer />
    </Suspense>
  );
}
