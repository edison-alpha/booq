"use client";

import { useEffect, useRef, useState } from "react";
import { Cover } from "@/components/media/cover";
import { LazyVideo } from "@/components/media/lazy-video";
import { Segmented } from "@/components/tabs/segmented";
import { MEDIA_SIZES, pxOf, useMediaSize } from "@/lib/media-size";
import { toast } from "sonner";
import { downloadAssets } from "@/lib/api/connect";
import { useProjects, useTask, useTaskActions } from "@/lib/api/projects";
import type { Task, TaskAttachment, TaskDetail, TaskStatusDef } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { ErrorState } from "@/components/empty/error-state";
import { Icon } from "@/components/icon/icon";
import { TextArea, TextInput } from "@/components/input/text-input";
import { Skeleton } from "@/components/loading/skeleton";
import { FileViewer, fileType } from "@/components/media/file-viewer";
import { ConfirmDialog } from "@/components/modal/confirm-dialog";
import { FullModal } from "@/components/modal/full-modal";
import { StatusPill } from "@/modules/Projects/components/badges";
import { PlatformPicker, TagsPicker, TopicPicker } from "@/modules/Projects/components/task-meta";
import { ReviewCard } from "@/modules/Projects/components/review-card";
import { isFinished } from "@/modules/Projects/utils/meta";
import {
  AssigneePicker,
  DuePicker,
  PriorityPicker,
  StatusPicker,
} from "@/modules/Projects/components/task-pickers";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** A real preview of the file: the picture itself, the first frame of a video, or an icon for the rest. */
function Tile({ a, height }: { a: TaskAttachment; height: number }) {
  const type = fileType(a);
  return (
    <span
      style={{ height }}
      className="relative grid w-full place-items-center overflow-hidden rounded-xl bg-black/40"
    >
      {type === "image" && a.url ? (
        <Cover
          src={a.url}
          sizes="(min-width: 1024px) 40vw, 90vw"
        />
      ) : type === "video" && a.url ? (
        <>
          <LazyVideo src={a.url} />
          <span className="absolute grid size-10 place-items-center rounded-full bg-black/55">
            <Icon
              name="play"
              size={18}
              className="text-white"
            />
          </span>
        </>
      ) : (
        <span className="flex flex-col items-center gap-1.5 text-t3">
          <Icon
            name={type === "audio" ? "music" : "doc"}
            size={32}
          />
          <span className="text-xs uppercase">{a.name.split(".").pop()}</span>
        </span>
      )}
    </span>
  );
}

function Attachments({ t }: { t: TaskDetail }) {
  const { attach, detach, review } = useTaskActions();
  const file = useRef<HTMLInputElement>(null);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [tile, setTile] = useMediaSize("tile");
  return (
    <section
      aria-label="Attachments"
      className="flex flex-col gap-2.5"
    >
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-[13px] font-semibold">
          Attachments ({t.attachmentList.length})
        </h3>
        {t.attachmentList.length > 0 && (
          <Segmented
            label="Preview size"
            value={tile}
            onChange={setTile}
            options={MEDIA_SIZES.tile}
          />
        )}
        <Button
          size="sm"
          icon="upload"
          disabled={attach.isPending}
          onClick={() => file.current?.click()}
        >
          {attach.isPending ? "Uploading…" : "Attach file"}
        </Button>
        <input
          ref={file}
          type="file"
          multiple
          aria-label="Attach files"
          className="sr-only"
          onChange={(e) => {
            for (const f of Array.from(e.target.files ?? []))
              attach.mutate(
                { id: t.id, file: f },
                { onError: (er) => toast.error(`${f.name}: ${er.message}`) },
              );
            e.target.value = "";
          }}
        />
      </div>
      {t.attachmentList.length === 0 ? (
        <p className="rounded-xl bg-s2 px-3.5 py-3 text-[13px] text-t3">
          No files yet. Attach a video to have booq review it, or any picture, brief or document.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {t.attachmentList.map((a, i) => (
            <li
              key={a.assetId}
              className={cn(
                "flex flex-col gap-2 rounded-2xl bg-s2 p-2.5",
                a.review && "sm:col-span-2",
              )}
            >
              <button
                type="button"
                disabled={!a.stored}
                onClick={() => setOpen(i)}
                aria-label={`View ${a.name}`}
                className="rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-blue2 disabled:cursor-default"
              >
                <Tile
                  a={a}
                  height={pxOf("tile", tile) ?? 160}
                />
              </button>
              <div className="flex items-center gap-2 px-1">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{a.name}</span>
                  <span className="block text-xs text-t3">
                    {a.sizeLabel}
                    {a.duration ? ` · ${a.duration}` : ""}
                  </span>
                </span>
                {a.stored && (
                  <button
                    type="button"
                    aria-label={`Download ${a.name}`}
                    onClick={() =>
                      void downloadAssets([a.assetId]).catch((e: Error) => toast.error(e.message))
                    }
                    className="grid size-8 place-items-center rounded-full text-t2 outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2"
                  >
                    <Icon
                      name="download"
                      size={16}
                    />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${a.name} from this task`}
                  disabled={detach.isPending}
                  onClick={() =>
                    detach.mutate(
                      { id: t.id, assetId: a.assetId },
                      { onError: (e) => toast.error(e.message) },
                    )
                  }
                  className="grid size-8 place-items-center rounded-full text-t3 outline-none hover:bg-s3 hover:text-red focus-visible:ring-2 focus-visible:ring-blue2"
                >
                  <Icon
                    name="trash"
                    size={16}
                  />
                </button>
              </div>
              {a.kind === "Video" && a.stored && (
                <div className="flex items-center gap-2 px-1">
                  <Button
                    size="sm"
                    icon="eye"
                    disabled={reviewing !== null}
                    onClick={() => {
                      setReviewing(a.assetId);
                      review.mutate(
                        { id: t.id, assetId: a.assetId },
                        {
                          onError: (e) => toast.error(e.message),
                          onSettled: () => setReviewing(null),
                        },
                      );
                    }}
                  >
                    {reviewing === a.assetId
                      ? "Watching the video…"
                      : a.review
                        ? "Review again"
                        : "Review this video"}
                  </Button>
                  {a.review && (
                    <span className="text-xs text-t3">Last reviewed {when(a.review.at ?? "")}</span>
                  )}
                </div>
              )}
              {a.review && <ReviewCard review={a.review} />}
            </li>
          ))}
        </ul>
      )}
      <FileViewer
        files={t.attachmentList.map((a) => ({
          id: a.assetId,
          name: a.name,
          url: a.url,
          mime: a.mime,
          kind: a.kind,
          size: a.sizeLabel,
        }))}
        index={open}
        onIndex={setOpen}
        onDownload={(f) => void downloadAssets([f.id]).catch((e: Error) => toast.error(e.message))}
      />
    </section>
  );
}

function Comments({ t }: { t: TaskDetail }) {
  const { comment } = useTaskActions();
  const [body, setBody] = useState("");
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [t.commentList.length]);
  const send = () =>
    comment.mutate(
      { id: t.id, body: body.trim() },
      { onSuccess: () => setBody(""), onError: (e) => toast.error(e.message) },
    );
  return (
    <section
      aria-label="Comments"
      className="flex min-h-0 flex-1 flex-col"
    >
      <h3 className="px-5 pb-2 pt-4 text-[13px] font-semibold">
        Comments ({t.commentList.length})
      </h3>
      <ul className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-5 pb-3">
        {t.commentList.length === 0 && <li className="text-[13px] text-t3">Nothing said yet.</li>}
        {t.commentList.map((c) => (
          <li
            key={c.id}
            className="flex flex-col gap-0.5 rounded-xl bg-s2 px-3.5 py-2.5"
          >
            <span className="flex items-baseline gap-2 text-xs">
              <b>{c.author}</b>
              <span className="text-t3">{when(c.at)}</span>
            </span>
            <span className="whitespace-pre-wrap text-[13px] text-t2">{c.body}</span>
          </li>
        ))}
        <li
          ref={end}
          aria-hidden="true"
        />
      </ul>
      <form
        className="flex gap-2 border-t border-white/5 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (body.trim() && !comment.isPending) send();
        }}
      >
        <TextInput
          aria-label="Write a comment"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write a comment"
        />
        <Button
          type="submit"
          variant="primary"
          disabled={comment.isPending || !body.trim()}
        >
          Post
        </Button>
      </form>
    </section>
  );
}

function Prop({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-t3">{label}</span>
      {children}
    </div>
  );
}

function Fields({ t, statuses }: { t: TaskDetail; statuses: TaskStatusDef[] }) {
  const { update } = useTaskActions();
  const [title, setTitle] = useState(t.title);
  const [description, setDescription] = useState(t.description);
  useEffect(() => {
    setTitle(t.title);
    setDescription(t.description);
  }, [t.id, t.title, t.description]);
  const save = (
    patch: Partial<
      Pick<Task, "title" | "description" | "status" | "priority" | "assigneeId" | "dueDate">
    >,
  ) => update.mutate({ id: t.id, ...patch }, { onError: (e) => toast.error(e.message) });
  return (
    <>
      <TextInput
        aria-label="Title"
        value={title}
        maxLength={200}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => title.trim() && title.trim() !== t.title && save({ title: title.trim() })}
        className="h-14 bg-transparent px-0 text-2xl font-bold"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Prop label="Status">
          <StatusPicker
            task={t}
            statuses={statuses}
          />
        </Prop>
        <Prop label="Priority">
          <PriorityPicker
            task={t}
            label
          />
        </Prop>
        <Prop label="Assignee">
          <AssigneePicker task={t} />
        </Prop>
        <Prop label="Due date">
          <DuePicker task={t} />
        </Prop>
        <Prop label="Topic">
          <TopicPicker task={t} />
        </Prop>
        <Prop label="Published on">
          <PlatformPicker task={t} />
        </Prop>
      </div>
      <Prop label="Tags">
        <TagsPicker task={t} />
      </Prop>
      <Prop label="Description">
        <TextArea
          aria-label="Description"
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => description !== t.description && save({ description })}
          placeholder="What done looks like, links, constraints."
        />
      </Prop>
    </>
  );
}

function Content({ t, onClose }: { t: TaskDetail; onClose: () => void }) {
  const { remove } = useTaskActions();
  const projects = useProjects();
  const statuses = projects.data?.data.find((p) => p.id === t.projectId)?.statuses ?? [];
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-5 overflow-y-auto p-5 sm:px-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-t3">
          <StatusPill
            name={t.statusName}
            color={t.statusColor}
            icon={t.statusIcon}
            group={t.statusGroup}
          />
          <span>{t.projectName}</span>
          {isFinished(t.statusGroup) && t.completedAt && (
            <span>Finished {when(t.completedAt)}</span>
          )}
        </div>
        <Fields
          t={t}
          statuses={statuses}
        />
        <Attachments t={t} />
        <div className="flex h-96 flex-col rounded-2xl bg-s1/40 md:hidden">
          <Comments t={t} />
        </div>
        <div>
          <Button
            variant="danger"
            size="sm"
            icon="trash"
            onClick={() => setConfirm(true)}
          >
            Delete task
          </Button>
        </div>
      </div>
      <div className="hidden w-[380px] shrink-0 flex-col border-l border-white/5 bg-s1/40 md:flex">
        <Comments t={t} />
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete ${t.displayId}?`}
        confirmLabel="Delete task"
        danger
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(t.id, {
            onSuccess: () => {
              setConfirm(false);
              toast.success(`${t.displayId} deleted.`);
              onClose();
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        Its comments are deleted with it. Attached files stay in the library.
      </ConfirmDialog>
    </>
  );
}

/** One task, opened as a full-screen dialog: fields and files on the left, the conversation on the right. */
export function TaskPanel({ id, onClose }: { id: string | null; onClose: () => void }) {
  const q = useTask(id);
  return (
    <FullModal
      open={Boolean(id)}
      onOpenChange={(o) => !o && onClose()}
      title={
        <>
          <Icon
            name="check"
            size={16}
            className="text-t3"
          />
          <span>{q.data?.displayId ?? "Task"}</span>
        </>
      }
    >
      {q.isPending && id ? (
        <div className="flex flex-1 flex-col gap-3 p-8">
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : q.isError ? (
        <div className="m-auto">
          <ErrorState
            message={q.error.message}
            onRetry={() => void q.refetch()}
          />
        </div>
      ) : q.data ? (
        <>
          <Content
            t={q.data}
            onClose={onClose}
          />
        </>
      ) : null}
    </FullModal>
  );
}
