"use client";

import { toast } from "sonner";
import { Button, IconButton } from "@/components/button/button";

type Props = { count: number; onDelete: () => void; onClear: () => void };

export function SelectionBar({ count, onDelete, onClear }: Props) {
  return (
    <div
      role="toolbar"
      aria-label="Selection"
      className="flex flex-wrap items-center gap-3 rounded-2xl bg-s3 px-4 py-2.5 text-[13px] shadow-pop"
    >
      <b>{count} selected</b>
      <Button
        size="sm"
        icon="download"
        onClick={() => toast("Download started (simulated).")}
      >
        Download
      </Button>
      <Button
        size="sm"
        icon="trash"
        onClick={onDelete}
      >
        Delete
      </Button>
      <span className="flex-1" />
      <IconButton
        icon="close"
        label="Clear selection"
        tone="plain"
        small
        onClick={onClear}
      />
    </div>
  );
}
