import type { Metadata } from "next";
import { Suspense } from "react";
import { Project } from "@/modules/Projects/Project";

export const metadata: Metadata = { title: "Task" };

export default async function TaskPage({
  params,
}: {
  params: Promise<{ id: string; task: string }>;
}) {
  const { id, task } = await params;
  return (
    <Suspense>
      <Project
        id={id}
        taskRef={task}
      />
    </Suspense>
  );
}
