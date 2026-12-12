"use client";

import { useDroppable } from "@dnd-kit/core";
import { useState } from "react";
import { type Job } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { IconButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import type { Col } from "@/modules/Pipeline/@types/type";
import { ShortCard } from "@/modules/Pipeline/shared/short-card";

export function Column({
  col,
  jobs,
  onAdd,
  draggable,
}: {
  col: Col;
  jobs: Map<string, Job>;
  onAdd?: () => void;
  draggable: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key, disabled: !col.droppable });
  const [all, setAll] = useState(false);
  const shown = all ? col.items : col.items.slice(0, 4);
  return (
    <section
      ref={setNodeRef}
      aria-label={col.label}
      className={cn(
        "flex max-h-[calc(100vh-11rem)] min-h-64 w-[300px] shrink-0 flex-col gap-2.5 rounded-card bg-s1 p-3 transition-shadow",
        isOver && "ring-2 ring-blue2 ring-inset",
      )}
    >
      <div className="flex items-center gap-2 text-[13px]">
        <span className="inline-flex items-center gap-[7px]">
          <i
            className="size-2 rounded-full"
            style={{ background: col.color }}
          />
          <b>{col.label}</b>
        </span>
        <span className="text-t3">{col.items.length}</span>
        <span className="flex-1" />
        {onAdd && (
          <IconButton
            icon="plus"
            label={`Add short to ${col.label}`}
            tone="plain"
            small
            onClick={onAdd}
          />
        )}
      </div>
      <div className="-mr-1 flex min-h-0 flex-col gap-2.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
        {shown.map((s) => (
          <ShortCard
            key={s.id}
            short={s}
            job={s.currentJobId ? jobs.get(s.currentJobId) : undefined}
            draggable={draggable}
          />
        ))}
        {col.items.length > 4 && (
          <button
            onClick={() => setAll((v) => !v)}
            className="shrink-0 rounded-xl py-1.5 text-[13px] text-t2 hover:bg-s2"
          >
            {all ? "Show less" : `Show ${col.items.length - 4} more`}
          </button>
        )}
        {col.items.length === 0 && <div className="px-1 py-2 text-xs text-t3">No cards here.</div>}
      </div>
      {onAdd && (
        <button
          onClick={onAdd}
          className="flex items-center justify-center gap-1.5 rounded-xl py-2 text-[13px] text-t3 hover:bg-s2 hover:text-t1"
        >
          <Icon
            name="plus"
            size={14}
          />
          Add card
        </button>
      )}
    </section>
  );
}
