"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { downloadAssets } from "@/lib/api/connect";
import { FileViewer } from "@/components/media/file-viewer";
import type { Asset } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Chip } from "@/components/badge/chip";
import { Card } from "@/components/card/card";
import { Checkbox } from "@/components/checkbox/checkbox";
import { Thumb } from "@/modules/Assets/components/thumb";
import { KIND_COLOR } from "@/modules/Assets/utils/constant";

type Props = { assets: Asset[]; selected: string[]; onToggle: (id: string) => void };

export function AssetsGrid({ assets, selected, onToggle }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-4">
      <FileViewer
        files={assets.map((a) => ({
          id: a.id,
          name: a.name,
          url: a.url ?? null,
          mime: a.mime,
          kind: a.kind,
          size: a.size,
        }))}
        index={open}
        onIndex={setOpen}
        onDownload={(f) => downloadAssets([f.id]).catch((e: Error) => toast.error(e.message))}
      />
      {assets.map((a, i) => (
        <Card
          key={a.id}
          className={cn(
            "gap-2.5 p-3 transition hover:bg-s2",
            selected.includes(a.id) && "ring-1 ring-blue",
          )}
        >
          <button
            type="button"
            onClick={() => setOpen(i)}
            aria-label={`View ${a.name}`}
            className="block w-full rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-blue2"
          >
            <Thumb a={a} />
          </button>
          <div className="flex items-center gap-2 text-[13px]">
            <Checkbox
              label={`Select ${a.name}`}
              checked={selected.includes(a.id)}
              onChange={() => onToggle(a.id)}
            />
            <Link
              href={`/assets/${a.id}`}
              className="min-w-0 flex-1 truncate font-medium hover:underline"
            >
              {a.name}
            </Link>
          </div>
          <div className="flex items-center gap-2 text-xs text-t3">
            <Chip color={KIND_COLOR[a.kind]}>{a.kind === "Brand" ? "Brand kit" : a.kind}</Chip>
            <span className="truncate">
              {a.size}
              {a.meta ? ` · ${a.meta}` : ""}
            </span>
          </div>
        </Card>
      ))}
    </div>
  );
}
