import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-skel rounded-[10px] bg-[linear-gradient(90deg,var(--s2),var(--s3),var(--s2))] bg-[length:200%_100%]",
        className,
      )}
    />
  );
}
