import type { ReactNode } from "react";

export function SectionHead({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-bold">{title}</h3>
        {subtitle && <span className="text-xs text-t3">{subtitle}</span>}
      </div>
      {actions}
    </div>
  );
}
