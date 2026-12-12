import type { Metadata } from "next";
import { Suspense } from "react";
import { Team } from "@/modules/Team/Team";

export const metadata: Metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <Suspense>
      <Team />
    </Suspense>
  );
}
