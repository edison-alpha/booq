"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useDocActions, useProjectDocs } from "@/lib/api/projects";
import type { ProjectDoc } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { Icon } from "@/components/icon/icon";
import { TextArea, TextInput } from "@/components/input/text-input";
import { Skeleton } from "@/components/loading/skeleton";
import { ConfirmDialog } from "@/components/modal/confirm-dialog";

const when = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function DocEditor({
  doc,
  projectId,
  onGone,
}: {
  doc: ProjectDoc;
  projectId?: string;
  onGone: () => void;
}) {
  const { update, remove } = useDocActions(projectId);
  const [title, setTitle] = useState(doc.title);
  const [body, setBody] = useState(doc.body);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    setTitle(doc.title);
    setBody(doc.body);
  }, [doc.id, doc.title, doc.body]);
  const dirty = title.trim() !== doc.title || body !== doc.body;
  const save = () =>
    title.trim() &&
    update.mutate(
      { id: doc.id, title: title.trim(), body },
      { onSuccess: () => toast.success("Doc saved."), onError: (e) => toast.error(e.message) },
    );
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-3xl bg-s1 p-5">
      <div className="flex items-center gap-2">
        <TextInput
          aria-label="Doc title"
          value={title}
          maxLength={160}
          onChange={(e) => setTitle(e.target.value)}
          className="h-11 flex-1 bg-transparent px-0 text-lg font-bold"
        />
        <Button
          variant="primary"
          size="sm"
          disabled={!dirty || update.isPending || !title.trim()}
          onClick={save}
        >
          {update.isPending ? "Saving…" : "Save"}
        </Button>
        <button
          type="button"
          aria-label={`Delete ${doc.title}`}
          onClick={() => setConfirm(true)}
          className="grid size-9 place-items-center rounded-full text-t3 outline-none hover:bg-s2 hover:text-red focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <Icon
            name="trash"
            size={16}
          />
        </button>
      </div>
      <p className="text-xs text-t3">
        {doc.author ? `${doc.author} · ` : ""}updated {when(doc.updatedAt)}
      </p>
      <TextArea
        aria-label="Doc text"
        value={body}
        rows={18}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write the brief, notes or decisions for this project."
        className="min-h-[360px] flex-1 font-sans"
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete ${doc.title}?`}
        confirmLabel="Delete doc"
        danger
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(doc.id, {
            onSuccess: () => {
              setConfirm(false);
              onGone();
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        The doc is deleted for everyone in this workspace.
      </ConfirmDialog>
    </div>
  );
}

/** Notes that belong to one project: briefs, decisions, scripts in plain text. */
export function ProjectDocs({ projectId }: { projectId: string }) {
  const q = useProjectDocs(projectId);
  const { create } = useDocActions(projectId);
  const [picked, setPicked] = useState<string | null>(null);
  const docs = q.data?.data ?? [];
  const current = docs.find((d) => d.id === picked) ?? docs[0] ?? null;
  const add = () =>
    create.mutate(
      { title: "Untitled doc" },
      { onSuccess: (d) => setPicked(d.id), onError: (e) => toast.error(e.message) },
    );

  if (q.isPending) return <Skeleton className="h-72" />;
  if (q.isError)
    return (
      <ErrorState
        message={q.error.message}
        onRetry={() => void q.refetch()}
      />
    );
  if (docs.length === 0)
    return (
      <EmptyState
        icon="doc"
        title="No docs in this project"
        hint="Keep the brief, decisions and scripts next to the tasks they belong to."
        action={
          <Button
            variant="primary"
            icon="plus"
            disabled={create.isPending}
            onClick={add}
          >
            New doc
          </Button>
        }
      />
    );
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-start">
      <nav
        aria-label="Docs"
        className="flex w-full shrink-0 flex-col gap-1 md:w-64"
      >
        <Button
          size="sm"
          icon="plus"
          disabled={create.isPending}
          onClick={add}
        >
          New doc
        </Button>
        {docs.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setPicked(d.id)}
            aria-current={current?.id === d.id ? "true" : undefined}
            className={cn(
              "flex flex-col rounded-xl px-3 py-2 text-left outline-none hover:bg-s1 focus-visible:ring-2 focus-visible:ring-blue2",
              current?.id === d.id && "bg-s1",
            )}
          >
            <span className="truncate text-[13px] font-semibold">{d.title}</span>
            <span className="text-xs text-t3">{when(d.updatedAt)}</span>
          </button>
        ))}
      </nav>
      {current && (
        <DocEditor
          doc={current}
          projectId={projectId}
          onGone={() => setPicked(null)}
        />
      )}
    </div>
  );
}
