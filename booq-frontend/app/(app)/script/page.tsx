import type { Metadata } from "next";
import { Suspense } from "react";
import { ScriptStudio } from "@/components/script/script-studio";

export const metadata: Metadata = { title: "AI Script Studio" };

export default function ScriptPage() {
  return (
    <Suspense>
      <ScriptStudio />
    </Suspense>
  );
}
