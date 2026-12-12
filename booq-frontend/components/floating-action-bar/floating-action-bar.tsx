import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { IconName } from "@/lib/icons";
import { Icon } from "@/components/icon/icon";

/** Floating bar for bulk actions. Render it only while something is selected. */
export function ActionBar({
  title,
  label,
  onClear,
  children,
}: {
  title: string;
  label: string;
  onClear: () => void;
  children: ReactNode;
}) {
  return (
    <div
      role="toolbar"
      aria-label={label}
      className="fixed bottom-6 left-1/2 z-[120] flex max-w-[calc(100vw-24px)] -translate-x-1/2 animate-[ddpop_.15s_ease-out] items-center gap-1 overflow-x-auto rounded-full bg-[#1b1b1b] p-1.5 pl-4 text-[13px] shadow-pop ring-1 ring-s3 [scrollbar-width:none]"
    >
      <b className="mr-2 whitespace-nowrap">{title}</b>
      {children}
      <button
        type="button"
        aria-label="Clear selection"
        onClick={onClear}
        className="ml-1 grid size-8 shrink-0 place-items-center rounded-full text-t2 outline-none hover:bg-s3 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2"
      >
        <Icon
          name="close"
          size={14}
        />
      </button>
    </div>
  );
}

export function ActionBarItem({
  icon,
  children,
  onClick,
  disabled,
  className,
}: {
  icon: IconName;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 font-medium outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2 disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
    >
      <Icon
        name={icon}
        size={14}
      />
      {children}
    </button>
  );
}
