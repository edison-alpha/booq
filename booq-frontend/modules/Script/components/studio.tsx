"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useShort } from "@/lib/api/hooks";
import { Skeleton } from "@/components/loading/skeleton";
import { ErrorState } from "@/components/empty/error-state";
import { TABS } from "@/modules/Script/utils/constant";
import { Loaded } from "@/modules/Script/components/loaded";

export function Studio({
  id,
  shorts,
  onPick,
}: {
  id: string;
  shorts: { id: string; title: string }[];
  onPick: (id: string) => void;
}) {
  const q = useShort(id);
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("Draft"));
  if (q.isError)
    return (
      <ErrorState
        message={q.error.message}
        onRetry={() => q.refetch()}
      />
    );
  if (!q.data) return <Skeleton className="h-96" />;
  return (
    <Loaded
      key={q.data.id}
      short={q.data}
      shorts={shorts}
      onPick={onPick}
      tab={tab}
      setTab={(t) => void setTab(t)}
    />
  );
}
