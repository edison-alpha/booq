"use client";

import { useState } from "react";
import { useProjectFiles } from "@/lib/api/projects";
import { Button } from "@/components/button/button";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { Icon } from "@/components/icon/icon";
import { Skeleton } from "@/components/loading/skeleton";
import { FileViewer, fileType } from "@/components/media/file-viewer";

/** Every file attached to a task of this project, opened in the full-screen viewer. */
export function ProjectFiles({
  projectId,
  onOpenTask,
}: {
  projectId: string;
  onOpenTask: (id: string) => void;
}) {
  const q = useProjectFiles(projectId);
  const [index, setIndex] = useState<number | null>(null);

  if (q.isPending) return <Skeleton className="h-56" />;
  if (q.isError)
    return (
      <ErrorState
        message={q.error.message}
        onRetry={() => void q.refetch()}
      />
    );
  const files = q.data.data;
  if (files.length === 0)
    return (
      <EmptyState
        icon="image"
        title="No files in this project"
        hint="Files attached to a task show up here. Open a task and use Attach."
      />
    );
  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-3">
        {files.map((f, i) => {
          const type = fileType({ name: f.name, mime: f.mime });
          return (
            <li
              key={`${f.assetId}-${f.taskId}`}
              className="flex flex-col overflow-hidden rounded-2xl bg-s1"
            >
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Open ${f.name}`}
                className="relative grid aspect-video place-items-center bg-s2 outline-none focus-visible:ring-2 focus-visible:ring-blue2"
              >
                {type === "image" && f.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={f.url}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : type === "video" && f.url ? (
                  <video
                    src={`${f.url}#t=0.5`}
                    preload="metadata"
                    muted
                    className="size-full object-cover"
                  />
                ) : (
                  <Icon
                    name={type === "audio" ? "music" : "doc"}
                    size={28}
                    className="text-t3"
                  />
                )}
              </button>
              <div className="flex flex-col gap-0.5 p-3">
                <span className="truncate text-[13px] font-medium">{f.name}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onOpenTask(f.taskId)}
                  className="-ml-2 w-fit"
                >
                  {f.taskDisplayId} · {f.sizeLabel}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <FileViewer
        files={files.map((f) => ({
          id: f.assetId,
          name: f.name,
          url: f.url,
          mime: f.mime,
          kind: f.kind,
          size: f.sizeLabel,
        }))}
        index={index}
        onIndex={setIndex}
      />
    </>
  );
}
