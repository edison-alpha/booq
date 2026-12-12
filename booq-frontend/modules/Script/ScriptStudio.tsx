"use client";

import { parseAsString, useQueryState } from "nuqs";
import { useShorts } from "@/lib/api/hooks";
import { Skeleton } from "@/components/loading/skeleton";
import { ErrorState } from "@/components/empty/error-state";
import { Studio } from "@/modules/Script/components/studio";

export function ScriptStudio() {
  const list = useShorts();
  const [shortId, setShortId] = useQueryState("short", parseAsString);
  const shorts = list.data?.data ?? [];
  const id = shortId ?? shorts.find((s) => s.stage === "Scripting")?.id ?? shorts[0]?.id;
  if (list.isError)
    return (
      <ErrorState
        message={list.error.message}
        onRetry={() => list.refetch()}
      />
    );
  if (!id) return <Skeleton className="h-96" />;
  return (
    <Studio
      key={id}
      id={id}
      shorts={shorts.map((s) => ({ id: s.id, title: s.title }))}
      onPick={(v) => void setShortId(v)}
    />
  );
}
