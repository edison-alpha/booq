import { type HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Card({
  className,
  flush,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { flush?: boolean }) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-card bg-s1",
        flush ? "gap-0 overflow-hidden" : "gap-3.5 p-5",
        className,
      )}
      {...rest}
    />
  );
}
