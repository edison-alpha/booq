"use client";

import Link from "next/link";
import { format, isToday, startOfDay } from "date-fns";
import { type Short } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { STAGE_COLOR } from "@/lib/pipeline-meta";
import { FragmentRows } from "@/modules/Pipeline/shared/fragment-rows";

export function Timeline({ shorts }: { shorts: Short[] }) {
  const base = startOfDay(new Date());
  const days = Array.from(
    { length: 21 },
    (_, i) => new Date(base.getTime() + (i - 6) * 86_400_000),
  );
  const rows = shorts
    .filter((s) => s.dueDate)
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
  const idx = (iso: string) =>
    Math.round((startOfDay(new Date(iso)).getTime() - days[0].getTime()) / 86_400_000);
  return (
    <div className="overflow-x-auto rounded-card bg-s1 p-3">
      <div
        className="grid min-w-[900px] gap-y-1.5"
        style={{ gridTemplateColumns: "200px repeat(21, minmax(28px, 1fr))" }}
      >
        <span />
        {days.map((d) => (
          <span
            key={d.toISOString()}
            className={cn(
              "flex flex-col items-center text-[11px] text-t3",
              isToday(d) && "text-blue2",
            )}
          >
            {format(d, "EEEEE")}
            <b className="text-[13px]">{format(d, "d")}</b>
          </span>
        ))}
        {rows.map((s) => {
          const end = Math.min(20, Math.max(0, idx(s.dueDate!)));
          const start = Math.max(0, end - (s.stage === "Ideas" ? 1 : 3));
          return (
            <FragmentRows key={s.id}>
              <Link
                href={`/shorts/${s.id}`}
                className="flex items-center gap-2 truncate pr-2 text-[13px] hover:underline"
              >
                <span className="size-[22px] shrink-0 overflow-hidden rounded-md bg-s3">
                  {s.cover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/media/${s.cover}.jpg`}
                      alt=""
                      className="size-full object-cover"
                    />
                  )}
                </span>
                <span className="truncate">{s.title}</span>
              </Link>
              <div
                className="flex h-7 items-center rounded-lg px-2 text-[11px] font-medium"
                style={{
                  gridColumn: `${start + 2} / ${end + 3}`,
                  background: `color-mix(in srgb, ${STAGE_COLOR[s.stage]} 25%, transparent)`,
                  color: STAGE_COLOR[s.stage],
                }}
              >
                {s.stage}
              </div>
            </FragmentRows>
          );
        })}
      </div>
    </div>
  );
}
