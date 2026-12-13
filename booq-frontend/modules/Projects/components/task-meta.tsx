"use client";

import { useMemo, useState } from "react";
import { TextButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";
import { PlatformMarks } from "@/components/icon/platform-marks";
import { OptionList } from "@/components/pickers/option-list";
import { PillButton } from "@/components/pickers/pill-button";
import { Popover } from "@/components/popover/popover";
import { useTasks } from "@/lib/api/projects";
import { PLATFORMS, type Platform, type Task, type TaskPublication } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useApply, type Patch } from "@/modules/Projects/components/task-pickers";
import { livePlatforms, vocabulary } from "@/modules/Projects/utils/publish";

const FIELD =
  "h-9 w-full rounded-xl bg-s2 px-3 text-[13px] outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2";

/** The topics and tags a project already uses, for the pickers to suggest. */
function useVocabulary(projectId: string) {
  const tasks = useTasks({ project: projectId });
  const list = tasks.data?.data;
  return useMemo(() => vocabulary(list ?? []), [list]);
}

/** A tag as a small chip. Without `onRemove` it is only a label. */
export function TagChip({ tag, onRemove }: { tag: string; onRemove?: () => void }) {
  return (
    <span className="inline-flex h-5 max-w-[120px] items-center gap-0.5 rounded-md bg-s3 px-1.5 text-[11.5px] text-t2">
      <span className="truncate">{tag}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove tag ${tag}`}
          className="-mr-1 grid size-4 place-items-center rounded text-t3 outline-none hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <Icon
            name="close"
            size={10}
          />
        </button>
      )}
    </span>
  );
}

/** Up to `max` tags and then "+N", for rows and cards. */
export function TagRow({ tags, max = 2 }: { tags: string[]; max?: number }) {
  if (!tags.length) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {tags.slice(0, max).map((t) => (
        <TagChip
          key={t}
          tag={t}
        />
      ))}
      {tags.length > max && (
        <span
          title={tags.slice(max).join(", ")}
          className="text-[11.5px] text-t3"
        >
          +{tags.length - max}
        </span>
      )}
    </span>
  );
}

export function TopicPicker({
  task,
  onChange,
  compact,
}: {
  task: Pick<Task, "id" | "projectId" | "topic">;
  onChange?: (p: Patch) => void;
  compact?: boolean;
}) {
  const apply = useApply(task, onChange);
  const vocab = useVocabulary(task.projectId);
  const [q, setQ] = useState("");
  const typed = q.trim();
  const topics =
    vocab.topics.includes(task.topic) || !task.topic ? vocab.topics : [task.topic, ...vocab.topics];
  const exact = topics.some((t) => t.toLowerCase() === typed.toLowerCase());
  return (
    <Popover
      width={250}
      onOpenChange={() => setQ("")}
      trigger={
        <PillButton
          empty={!task.topic}
          aria-label={`Topic: ${task.topic || "none"}`}
        >
          <Icon
            name="layers"
            size={14}
          />
          {(!compact || task.topic) && <span className="truncate">{task.topic || "No topic"}</span>}
        </PillButton>
      }
    >
      {(close) => (
        <div className="flex flex-col gap-1">
          <input
            autoFocus
            value={q}
            maxLength={40}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || !typed) return;
              e.preventDefault();
              apply({
                topic: topics.find((t) => t.toLowerCase() === typed.toLowerCase()) ?? typed,
              });
              close();
            }}
            placeholder="Find or create a topic..."
            aria-label="Find or create a topic"
            className={cn(FIELD, "mx-1 w-[calc(100%-8px)]")}
          />
          <OptionList
            selected={[task.topic]}
            onPick={(id) => {
              apply({ topic: id === task.topic ? "" : id });
              close();
            }}
            options={topics
              .filter((t) => !typed || t.toLowerCase().includes(typed.toLowerCase()))
              .map((t) => ({ id: t, label: t }))}
          />
          {typed && !exact && (
            <button
              type="button"
              className="mi"
              onClick={() => {
                apply({ topic: typed });
                close();
              }}
            >
              <Icon
                name="plus"
                size={14}
              />
              <span className="truncate">Create &ldquo;{typed}&rdquo;</span>
            </button>
          )}
          {!topics.length && !typed && (
            <p className="px-3 py-2 text-[13px] text-t3">
              Type a name to group related tasks, such as a series.
            </p>
          )}
          {task.topic && (
            <TextButton
              className="m-1"
              onClick={() => {
                apply({ topic: "" });
                close();
              }}
            >
              Remove topic
            </TextButton>
          )}
        </div>
      )}
    </Popover>
  );
}

export function TagsPicker({
  task,
  onChange,
}: {
  task: Pick<Task, "id" | "projectId" | "labels">;
  onChange?: (p: Patch) => void;
}) {
  const apply = useApply(task, onChange);
  const vocab = useVocabulary(task.projectId);
  const [q, setQ] = useState("");
  const typed = q.trim().replace(/^#/, "");
  const has = (t: string) => task.labels.some((l) => l.toLowerCase() === t.toLowerCase());
  const add = (t: string) => {
    if (!t || has(t) || task.labels.length >= 10) return;
    apply({ labels: [...task.labels, t] });
    setQ("");
  };
  const remove = (t: string) => apply({ labels: task.labels.filter((l) => l !== t) });
  const suggestions = vocab.tags.filter(
    (t) => !has(t) && (!typed || t.toLowerCase().includes(typed.toLowerCase())),
  );
  return (
    <Popover
      width={270}
      onOpenChange={() => setQ("")}
      trigger={
        <PillButton
          empty={!task.labels.length}
          aria-label={`Tags: ${task.labels.length ? task.labels.join(", ") : "none"}`}
          className="h-auto min-h-8 flex-wrap py-1"
        >
          {task.labels.length ? (
            <TagRow
              tags={task.labels}
              max={4}
            />
          ) : (
            <>
              <Icon
                name="hashtag"
                size={14}
              />
              <span>Add tags</span>
            </>
          )}
        </PillButton>
      }
    >
      <div className="flex flex-col gap-1">
        {task.labels.length > 0 && (
          <div className="flex flex-wrap gap-1 px-2 pb-1 pt-1">
            {task.labels.map((t) => (
              <TagChip
                key={t}
                tag={t}
                onRemove={() => remove(t)}
              />
            ))}
          </div>
        )}
        <input
          autoFocus
          value={q}
          maxLength={30}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(typed);
            }
          }}
          placeholder={
            task.labels.length >= 10 ? "10 tags is the limit" : "Type a tag and press Enter"
          }
          disabled={task.labels.length >= 10}
          aria-label="Add a tag"
          className={cn(FIELD, "mx-1 w-[calc(100%-8px)]")}
        />
        {suggestions.slice(0, 8).map((t) => (
          <button
            key={t}
            type="button"
            className="mi"
            onClick={() => add(t)}
          >
            <Icon
              name="hashtag"
              size={13}
            />
            <span className="truncate">{t}</span>
          </button>
        ))}
        {typed &&
          !has(typed) &&
          !vocab.tags.some((t) => t.toLowerCase() === typed.toLowerCase()) && (
            <button
              type="button"
              className="mi"
              onClick={() => add(typed)}
            >
              <Icon
                name="plus"
                size={14}
              />
              <span className="truncate">Create &ldquo;{typed}&rdquo;</span>
            </button>
          )}
      </div>
    </Popover>
  );
}

/** Where a task is planned or live. Each platform is off, planned or live, and a live one can carry the link. */
export function PlatformPicker({
  task,
  onChange,
  compact,
}: {
  task: Pick<Task, "id" | "publications">;
  onChange?: (p: Patch) => void;
  compact?: boolean;
}) {
  const apply = useApply(task, onChange);
  const by = new Map(task.publications.map((p) => [p.platform, p]));
  const set = (platform: Platform, next: Partial<TaskPublication> | null) => {
    const rest = task.publications.filter((p) => p.platform !== platform);
    const cur = by.get(platform);
    apply({
      publications: next
        ? [...rest, { platform, state: "planned", url: "", at: null, ...cur, ...next }]
        : rest,
    });
  };
  const live = livePlatforms(task).length;
  return (
    <Popover
      width={300}
      trigger={
        <PillButton
          empty={!task.publications.length}
          aria-label={`Published on: ${
            live
              ? livePlatforms(task)
                  .map((p) => p.platform)
                  .join(", ")
              : "nowhere yet"
          }`}
        >
          {task.publications.length ? (
            <PlatformMarks publications={task.publications} />
          ) : (
            <>
              <Icon
                name="share"
                size={14}
              />
              {!compact && <span>Not published</span>}
            </>
          )}
        </PillButton>
      }
    >
      <div className="flex flex-col">
        <div className="mh">Where is this published?</div>
        {PLATFORMS.map((p) => {
          const cur = by.get(p);
          return (
            <div
              key={p}
              className="flex flex-col gap-1.5 px-2 py-1.5"
            >
              <div className="flex items-center gap-2">
                <Logo
                  name={p}
                  size={18}
                />
                <span className="min-w-0 flex-1 truncate text-[13px]">{p}</span>
                <div
                  role="group"
                  aria-label={`${p} status`}
                  className="flex rounded-lg bg-s2 p-0.5 text-xs"
                >
                  {(["planned", "published"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={cur?.state === s}
                      onClick={() => set(p, cur?.state === s ? null : { state: s })}
                      className={cn(
                        "h-6 rounded-md px-2 outline-none focus-visible:ring-2 focus-visible:ring-blue2",
                        cur?.state === s ? "bg-s3 text-t1" : "text-t3 hover:text-t1",
                      )}
                    >
                      {s === "planned" ? "Planned" : "Live"}
                    </button>
                  ))}
                </div>
              </div>
              {cur?.state === "published" && (
                <input
                  key={cur.url}
                  defaultValue={cur.url}
                  maxLength={500}
                  inputMode="url"
                  placeholder="Link to the post (optional)"
                  aria-label={`${p} link`}
                  onBlur={(e) =>
                    e.target.value.trim() !== cur.url && set(p, { url: e.target.value.trim() })
                  }
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  className={cn(FIELD, "h-8 text-xs")}
                />
              )}
            </div>
          );
        })}
      </div>
    </Popover>
  );
}
