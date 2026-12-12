import { Skeleton } from "@/components/loading/skeleton";

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      className="flex flex-col gap-2 p-3"
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton
          key={i}
          className="h-12"
        />
      ))}
    </div>
  );
}
