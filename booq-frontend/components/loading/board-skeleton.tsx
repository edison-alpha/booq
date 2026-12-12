import { Skeleton } from "@/components/loading/skeleton";

export function BoardSkeleton({ cols }: { cols: number }) {
  return (
    <div
      className="flex gap-3.5 overflow-hidden"
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: cols }, (_, i) => (
        <div
          key={i}
          className="flex min-h-64 w-72 shrink-0 flex-col gap-2.5 rounded-card bg-s1 p-3"
        >
          <Skeleton className="h-[18px] w-1/2" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ))}
    </div>
  );
}
