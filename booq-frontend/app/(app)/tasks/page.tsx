import type { Metadata } from "next";
import { Suspense } from "react";
import { Tasks } from "@/modules/Tasks/Tasks";

export const metadata: Metadata = { title: "My tasks" };

export default function TasksPage() {
  return (
    <Suspense>
      <Tasks />
    </Suspense>
  );
}
