import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { empty?: boolean; tone?: "over" };

/** Inline property trigger used in rows and the task panel: transparent until hovered. */
export const PillButton = forwardRef<HTMLButtonElement, Props>(function PillButton(
  { empty, tone, className, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex h-8 max-w-full items-center gap-1.5 rounded-lg px-2 text-[13px] outline-none transition-colors hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2",
        empty ? "text-t3" : "text-t1",
        tone === "over" && "text-red",
        className,
      )}
      {...rest}
    />
  );
});
