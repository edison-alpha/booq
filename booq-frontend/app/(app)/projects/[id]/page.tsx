import type { Metadata } from "next";
import { Suspense } from "react";
import { Project } from "@/modules/Projects/Project";

export const metadata: Metadata = { title: "Project" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <Project id={id} />
    </Suspense>
  );
}
