import type { ReactNode } from "react";
import { IconTile } from "@/components/card/icon-tile";
import type { IconName } from "@/lib/icons";

export function EmptyState({
  icon,
  title,
  hint,
  action,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-s4 p-8 text-center text-sm text-t2"
    >
      <IconTile
        icon={icon}
        size={44}
      />
      <b className="text-base text-t1">{title}</b>
      {hint && <span className="max-w-sm">{hint}</span>}
      {action}
    </div>
  );
}
