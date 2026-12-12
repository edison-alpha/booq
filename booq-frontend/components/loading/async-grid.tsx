import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { Skeleton } from "@/components/loading/skeleton";
import type { IconName } from "@/lib/icons";

type Props<T> = {
  query: UseQueryResult<{ data: T[] }>;
  /** Height class of each placeholder card while loading, for example `h-40`. */
  skeletonClass: string;
  empty: { icon: IconName; title: string; hint: string; action?: ReactNode };
  children: (items: T[]) => ReactNode;
};

/** Grid of cards that handles loading, error and empty states, so the page only renders the cards. */
export function AsyncGrid<T>({ query, skeletonClass, empty, children }: Props<T>) {
  if (query.isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton
            key={i}
            className={skeletonClass}
          />
        ))}
      </div>
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        message={query.error.message}
        onRetry={() => query.refetch()}
      />
    );
  }
  if (!query.data.data.length) {
    return <EmptyState {...empty} />;
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{children(query.data.data)}</div>
  );
}
