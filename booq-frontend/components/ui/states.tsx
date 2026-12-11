import type { ReactNode } from "react";
import { Button } from "./button";
import { IconTile, Skeleton } from "./primitives";
import type { IconName } from "@/lib/icons";

export function EmptyState({ icon, title, hint, action }: { icon: IconName; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-s4 p-8 text-center text-sm text-t2">
      <IconTile icon={icon} size={44} />
      <b className="text-base text-t1">{title}</b>
      {hint && <span className="max-w-sm">{hint}</span>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-red/40 p-8 text-center text-sm text-t2">
      <IconTile icon="warning" size={44} className="text-red" />
      <b className="text-base text-t1">Could not load data</b>
      <span className="max-w-sm">{message}</span>
      <Button icon="refresh" onClick={onRetry}>
        Coba lagi
      </Button>
    </div>
  );
}

export function BoardSkeleton({ cols }: { cols: number }) {
  return (
    <div className="flex gap-3.5 overflow-hidden" aria-busy="true" aria-label="Loading">
      {Array.from({ length: cols }, (_, i) => (
        <div key={i} className="flex min-h-64 w-72 shrink-0 flex-col gap-2.5 rounded-card bg-s1 p-3">
          <Skeleton className="h-[18px] w-1/2" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2 p-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-12" />
      ))}
    </div>
  );
}
