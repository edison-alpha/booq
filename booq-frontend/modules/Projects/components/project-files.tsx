"use client";

import { useMemo, useState } from "react";
import { useProjectFiles } from "@/lib/api/projects";
import type { ProjectFile } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { Icon } from "@/components/icon/icon";
import { Skeleton } from "@/components/loading/skeleton";
import { FileViewer, fileType } from "@/components/media/file-viewer";

type Group = { taskId: string; displayId: string; title: string; files: ProjectFile[] };

function Thumb({ f, onClick }: { f: ProjectFile; onClick: () => void }) {
  const type = fileType({ name: f.name, mime: f.mime });
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl bg-s1">
      <button
        type="button"
        onClick={onClick}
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
        <span className="text-xs text-t3">{f.sizeLabel}</span>
      </div>
    </li>
  );
}

/** Every file attached to a task of this project, grouped by task. View a whole group, or all of them, in the full-screen viewer. */
export function ProjectFiles({
  projectId,
  onOpenTask,
}: {
  projectId: string;
  onOpenTask: (id: string) => void;
}) {
  const q = useProjectFiles(projectId);
  const [view, setView] = useState<{ files: ProjectFile[]; index: number } | null>(null);
  const [closed, setClosed] = useState<Set<string>>(new Set());

  const files = q.data?.data;
  const groups = useMemo(() => {
    const map = new Map<string, Group>();
    for (const f of files ?? []) {
      const g = map.get(f.taskId) ?? {
        taskId: f.taskId,
        displayId: f.taskDisplayId,
        title: f.taskTitle,
        files: [],
      };
      g.files.push(f);
      map.set(f.taskId, g);
    }
    return [...map.values()];
  }, [files]);

  if (q.isPending) return <Skeleton className="h-56" />;
  if (q.isError)
    return (
      <ErrorState
        message={q.error.message}
        onRetry={() => void q.refetch()}
      />
    );
  if (!files || files.length === 0)
    return (
      <EmptyState
        icon="image"
        title="No files in this project"
        hint="Files attached to a task show up here. Open a task and use Attach."
      />
    );

  const toggle = (id: string) =>
    setClosed((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2">
        <span className="flex-1 text-[13px] text-t3">
          {files.length} files in {groups.length} {groups.length === 1 ? "task" : "tasks"}
        </span>
        <Button
          size="sm"
          icon="eye"
          onClick={() => setView({ files, index: 0 })}
        >
          View all
        </Button>
      </div>
      {groups.map((g) => {
        const shut = closed.has(g.taskId);
        return (
          <section
            key={g.taskId}
            aria-label={`${g.displayId} files`}
            className="flex flex-col gap-3"
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-expanded={!shut}
                aria-label={`${shut ? "Expand" : "Collapse"} ${g.displayId}`}
                onClick={() => toggle(g.taskId)}
                className="grid size-7 place-items-center rounded-full text-t2 outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2"
              >
                <Icon
                  name={shut ? "chevronRight" : "chevronDown"}
                  size={16}
                />
              </button>
              <Icon
                name="folder"
                size={16}
                className="text-t3"
              />
              <button
                type="button"
                onClick={() => onOpenTask(g.taskId)}
                className="min-w-0 truncate rounded text-left text-[13px] font-semibold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue2"
              >
                <span className="text-t3">{g.displayId}</span> {g.title}
              </button>
              <span className="text-xs text-t3">{g.files.length}</span>
              <span className="flex-1" />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setView({ files: g.files, index: 0 })}
              >
                View all
              </Button>
            </div>
            {!shut && (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-3">
                {g.files.map((f, i) => (
                  <Thumb
                    key={`${f.assetId}-${f.taskId}`}
                    f={f}
                    onClick={() => setView({ files: g.files, index: i })}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}
      <FileViewer
        files={(view?.files ?? []).map((f) => ({
          id: f.assetId,
          name: f.name,
          url: f.url,
          mime: f.mime,
          kind: f.kind,
          size: f.sizeLabel,
        }))}
        index={view ? view.index : null}
        onIndex={(i) => setView((v) => (v && i !== null ? { ...v, index: i } : null))}
      />
    </div>
  );
}
