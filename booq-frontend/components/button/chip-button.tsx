import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { IconName } from "@/lib/icons";
import { Icon } from "@/components/icon/icon";

export type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  active?: boolean;
  icon?: IconName;
  size?: "sm" | "md";
  /** `soft` = tinted when active, `solid` = filled blue when active. */
  tone?: "soft" | "solid";
  children: ReactNode;
};

/** Selectable pill: filters, platform pickers, tag toggles. Sets `aria-pressed` itself. */
export function ChipButton({
  active,
  icon,
  size = "md",
  tone = "soft",
  className,
  children,
  type = "button",
  ...rest
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={cn(
        "inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue2",
        size === "sm" ? "h-8 px-3 text-xs" : "h-9 px-3.5 text-[13px]",
        active
          ? tone === "solid"
            ? "bg-blue text-white"
            : "bg-blue/20 text-blue2"
          : "bg-s2 text-t2 hover:bg-s3 hover:text-t1",
        className,
      )}
      {...rest}
    >
      {icon && (
        <Icon
          name={icon}
          size={15}
        />
      )}
      {children}
    </button>
  );
}

/** Selectable tile (model, platform, file kind). Pass `role="radio"` for single choice; otherwise it toggles `aria-pressed`. */
export function OptionCard({
  active,
  className,
  children,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  const radio = rest.role === "radio";
  return (
    <button
      type={type}
      aria-pressed={radio ? undefined : active}
      aria-checked={radio ? active : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-xl p-2.5 text-left text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue2",
        active ? "bg-blue/15 ring-1 ring-blue" : "bg-s2 hover:bg-s3",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
