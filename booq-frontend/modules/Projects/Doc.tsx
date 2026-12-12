"use client";

import { useRouter } from "next/navigation";
import { useDoc } from "@/lib/api/projects";
import { ErrorState } from "@/components/empty/error-state";
import { Skeleton } from "@/components/loading/skeleton";
import { NotFound } from "@/components/not-found/not-found";
import { DocEditor } from "@/modules/Projects/components/project-docs";

/** A doc that sits in a space or folder rather than inside one list. */
export function Doc({ id }: { id: string }) {
  const router = useRouter();
  const q = useDoc(id);
  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError)
    return q.error.message.toLowerCase().includes("not found") ? (
      <NotFound
        what="Doc"
        backHref="/projects"
        backLabel="Projects"
      />
    ) : (
      <ErrorState
        message={q.error.message}
        onRetry={() => void q.refetch()}
      />
    );
  return (
    <DocEditor
      doc={q.data}
      onGone={() => router.push("/projects")}
    />
  );
}
