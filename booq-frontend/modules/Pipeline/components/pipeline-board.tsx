"use client";

import { DndContext, DragOverlay } from "@dnd-kit/core";
import type { Job, Stage } from "@/lib/api/types";
import { Column } from "@/modules/Pipeline/components/column";
import { ShortCard } from "@/modules/Pipeline/shared/short-card";
import type { usePipelineBoard } from "@/modules/Pipeline/hooks/usePipelineBoard";

type Board = ReturnType<typeof usePipelineBoard>;

/** Drag-and-drop board. Columns are droppable only when grouped by stage. */
export function PipelineBoard({
  board,
  jobs,
  byStage,
  onAdd,
}: {
  board: Board;
  jobs: Map<string, Job>;
  byStage: boolean;
  onAdd: (stage: Stage) => void;
}) {
  return (
    <DndContext
      sensors={board.sensors}
      onDragStart={board.onDragStart}
      onDragEnd={board.onDragEnd}
      onDragCancel={board.cancelDrag}
    >
      <div className="-mx-4 -mb-10 flex gap-3.5 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8">
        {board.columns.map((c) => (
          <Column
            key={c.key}
            col={c}
            jobs={jobs}
            draggable={byStage}
            onAdd={byStage ? () => onAdd(c.key as Stage) : undefined}
          />
        ))}
      </div>
      <DragOverlay>
        {board.dragging && (
          <ShortCard
            short={board.dragging}
            overlay
          />
        )}
      </DragOverlay>
    </DndContext>
  );
}
