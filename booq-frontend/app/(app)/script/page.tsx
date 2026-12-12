import type { Metadata } from "next";
import { Suspense } from "react";
import { ScriptStudio } from "@/modules/Script/ScriptStudio";

export const metadata: Metadata = { title: "AI Script Studio" };

export default function ScriptPage() {
  return (
    <Suspense>
      <ScriptStudio />
    </Suspense>
  );
}
