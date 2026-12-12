import type { Metadata } from "next";
import { Suspense } from "react";
import { Assets } from "@/modules/Assets/Assets";

export const metadata: Metadata = { title: "Asset Library" };

export default function AssetsPage() {
  return (
    <Suspense>
      <Assets />
    </Suspense>
  );
}
