"use client";

import { cn } from "@/lib/cn";
import { Card } from "@/components/card/card";
import { IconTile } from "@/components/card/icon-tile";

export function StatCard({
  icon,
  label,
  value,
  delta,
  down,
}: {
  icon: Parameters<typeof IconTile>[0]["icon"];
  label: string;
  value: string;
  delta?: string;
  down?: boolean;
}) {
  return (
    <Card className="gap-3.5">
      <IconTile icon={icon} />
      <span className="text-[13px] text-t2">{label}</span>
      <div className="flex items-center gap-2.5">
        <b className="text-[28px] font-semibold leading-none tracking-tight">{value}</b>
        {delta && (
          <span
            className={cn(
              "rounded-[7px] px-[7px] py-0.5 text-xs font-semibold",
              down ? "bg-red/15 text-red" : "bg-green/15 text-green",
            )}
          >
            {delta}
          </span>
        )}
      </div>
    </Card>
  );
}
