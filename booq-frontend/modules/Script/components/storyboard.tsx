"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  useApproveStoryboard,
  useGenerateStoryboard,
  useNewStoryboardVersion,
  useRegeneratePanel,
  useSaveStoryboard,
  useStoryboard,
  useStoryboardNote,
  useSubmitStoryboard,
  useReferences,
} from "@/lib/api/studio";
import { CAMERAS, type Camera, type Storyboard, type StoryboardPanel } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { C } from "@/lib/pipeline-meta";
import { Button, IconButton } from "@/components/button/button";
import { Chip } from "@/components/badge/chip";
import { Card } from "@/components/card/card";
import { Icon } from "@/components/icon/icon";
import { control } from "@/components/input/text-input";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { Skeleton } from "@/components/loading/skeleton";
import { Select } from "@/components/select/select";
import { REVIEW_LABEL, clock, secs, when } from "@/modules/Script/utils/studio";

const fail = (e: Error) => toast.error(e.message);

export function StoryboardTab({ shortId, targetSec }: { shortId: string; targetSec: number }) {
  const q = useStoryboard(shortId);
  if (q.isError)
    return (
      <ErrorState
        message={q.error.message}
        onRetry={() => q.refetch()}
      />
    );
  if (!q.data) return <Skeleton className="h-96" />;
  return (
    <Board
      key={`${q.data.version}-${q.data.updatedAt}`}
      board={q.data}
      shortId={shortId}
      targetSec={targetSec}
    />
  );
}

function Board({
  board,
  shortId,
  targetSec,
}: {
  board: Storyboard;
  shortId: string;
  targetSec: number;
}) {
  const [panels, setPanels] = useState<StoryboardPanel[]>(board.panels);
  const [playing, setPlaying] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const refs = useReferences(shortId);
  const generate = useGenerateStoryboard(shortId);
  const save = useSaveStoryboard(shortId);
  const submit = useSubmitStoryboard(shortId);
  const approve = useApproveStoryboard(shortId);
  const reopen = useNewStoryboardVersion(shortId);
  const addNote = useStoryboardNote(shortId);
  const regen = useRegeneratePanel(shortId);

  const locked = board.status === "approved";
  const dirty = useMemo(
    () => JSON.stringify(panels) !== JSON.stringify(board.panels),
    [panels, board.panels],
  );
  const totalMs = panels.reduce((n, p) => n + p.durationMs, 0);
  const diff = Math.round(totalMs / 1000) - targetSec;
  const status = REVIEW_LABEL[board.status];

  useEffect(() => {
    if (playing === null) return;
    const t = setTimeout(
      () => setPlaying(playing + 1 < panels.length ? playing + 1 : null),
      panels[playing]?.durationMs ?? 1000,
    );
    return () => clearTimeout(t);
  }, [playing, panels]);

  const patch = (id: string, change: Partial<StoryboardPanel>) =>
    setPanels((all) => all.map((p) => (p.id === id ? { ...p, ...change } : p)));
  const move = (i: number, by: -1 | 1) =>
    setPanels((all) => {
      const next = [...all];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
  const addPanel = () =>
    setPanels((all) => [
      ...all,
      {
        id: crypto.randomUUID(),
        beat: "Beat",
        narration: "",
        visual: "",
        camera: "Medium",
        durationMs: 2000,
        overlayText: "",
        locked: false,
      },
    ]);

  const saveNow = () =>
    save.mutate(panels, { onSuccess: () => toast.success("Storyboard saved."), onError: fail });
  const runStep = (m: typeof submit, ok: string) => {
    const go = () => m.mutate(undefined, { onSuccess: () => toast.success(ok), onError: fail });
    if (dirty) save.mutate(panels, { onSuccess: go, onError: fail });
    else go();
  };
  const sendNote = (e: FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    addNote.mutate(note, { onSuccess: () => setNote(""), onError: fail });
  };

  if (board.version === 0)
    return (
      <Card className="gap-3 p-4">
        <EmptyState
          icon="clapper"
          title="No storyboard yet"
          hint="Claude plans one panel per script beat, with a camera and a duration based on how long the line takes to say. You review and edit every panel before anything is rendered."
          action={
            <Button
              variant="primary"
              icon="wand"
              disabled={generate.isPending}
              onClick={() => generate.mutate(undefined, { onError: fail })}
            >
              {generate.isPending ? "Planning panels…" : "Plan storyboard from script"}
            </Button>
          }
        />
      </Card>
    );

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-3">
        <Card className="gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[15px] font-bold">Storyboard v{board.version}</h2>
            <Chip color={status.color}>{status.label}</Chip>
            <span className="text-[13px] text-t2">
              {panels.length} panels · {clock(totalMs)} of {targetSec}s target
              {diff !== 0 && (
                <b className={cn("ml-1.5", Math.abs(diff) > 3 ? "text-red" : "text-amber")}>
                  {diff > 0 ? `${diff}s over` : `${-diff}s under`}
                </b>
              )}
            </span>
            <span className="flex-1" />
            <Button
              size="sm"
              icon={playing === null ? "play" : "pause"}
              onClick={() => setPlaying(playing === null ? 0 : null)}
              disabled={!panels.length}
            >
              {playing === null ? "Play animatic" : "Stop"}
            </Button>
          </div>
          {locked && (
            <p className="rounded-xl bg-s2 p-3 text-[13px] text-t2">
              This version is approved and locked. Create a new version to change panels.
            </p>
          )}
          {board.status === "in_review" && (
            <p className="rounded-xl bg-s2 p-3 text-[13px] text-t2">
              Waiting for approval. Editing a panel sends it back to draft.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {!locked && (
              <Button
                size="sm"
                icon="check"
                disabled={!dirty || save.isPending}
                onClick={saveNow}
              >
                {dirty ? "Save changes" : "Saved"}
              </Button>
            )}
            {board.status === "draft" && (
              <Button
                size="sm"
                variant="primary"
                icon="send"
                disabled={submit.isPending}
                onClick={() => runStep(submit, "Sent for review.")}
              >
                Submit for review
              </Button>
            )}
            {board.status === "in_review" && (
              <Button
                size="sm"
                variant="primary"
                icon="check"
                disabled={approve.isPending || dirty}
                onClick={() => runStep(approve, "Storyboard approved.")}
              >
                Approve storyboard
              </Button>
            )}
            {locked && (
              <Button
                size="sm"
                icon="repeat"
                disabled={reopen.isPending}
                onClick={() =>
                  reopen.mutate(undefined, {
                    onSuccess: () => toast.success("New draft version created."),
                    onError: fail,
                  })
                }
              >
                New version
              </Button>
            )}
            {!locked && (
              <Button
                size="sm"
                icon="wand"
                disabled={generate.isPending}
                onClick={() => {
                  if (dirty && !window.confirm("Replace your unsaved panel edits with a new plan?"))
                    return;
                  generate.mutate(undefined, {
                    onSuccess: () => toast.success("Panels planned again from the script."),
                    onError: fail,
                  });
                }}
              >
                Re-plan from script
              </Button>
            )}
          </div>
        </Card>

        <ol
          aria-label="Storyboard panels"
          className="flex flex-col gap-2"
        >
          {panels.map((p, i) => {
            const attached = (refs.data?.data ?? []).filter((r) => r.panelIds.includes(p.id));
            return (
              <li
                key={p.id}
                aria-current={playing === i ? "step" : undefined}
                className={cn(
                  "grid grid-cols-[56px_minmax(0,1fr)] gap-3 rounded-2xl bg-s1 p-3",
                  playing === i && "bg-s2",
                )}
              >
                <div className="flex flex-col items-center gap-1">
                  <div
                    className="grid aspect-[9/16] w-full place-items-center rounded-lg bg-s2 text-t3"
                    title="No keyframe yet"
                  >
                    <Icon
                      name="image"
                      size={18}
                    />
                  </div>
                  <span className="text-[11px] text-t3">{i + 1}</span>
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <div className="flex items-baseline gap-2 text-xs text-t3">
                    <b className="shrink-0 text-t2">{p.beat}</b>
                    <span className="truncate">{p.narration || "Silent panel"}</span>
                  </div>
                  <textarea
                    aria-label={`Panel ${i + 1} visual description`}
                    placeholder="What we see: subject, action, place, mood"
                    value={p.visual}
                    disabled={locked || p.locked}
                    rows={2}
                    onChange={(e) => patch(p.id, { visual: e.target.value })}
                    className={cn(
                      control,
                      "resize-none py-2 text-[13px] leading-snug disabled:opacity-60",
                    )}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      label={`Panel ${i + 1} camera`}
                      variant="field"
                      className="h-9 w-32 text-[13px]"
                      value={p.camera}
                      options={CAMERAS}
                      onChange={(v) => !locked && patch(p.id, { camera: v as Camera })}
                    />
                    <span className="relative">
                      <input
                        type="number"
                        min={0.5}
                        max={30}
                        step={0.1}
                        aria-label={`Panel ${i + 1} duration in seconds`}
                        value={(p.durationMs / 1000).toString()}
                        disabled={locked || p.locked}
                        onChange={(e) =>
                          patch(p.id, { durationMs: Math.round(Number(e.target.value) * 1000) })
                        }
                        className={cn(control, "h-9 w-[84px] pr-6 text-[13px] disabled:opacity-60")}
                      />
                      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-t3">
                        s
                      </span>
                    </span>
                    <input
                      aria-label={`Panel ${i + 1} on-screen text`}
                      placeholder="On-screen text"
                      value={p.overlayText}
                      disabled={locked || p.locked}
                      onChange={(e) => patch(p.id, { overlayText: e.target.value })}
                      className={cn(control, "h-9 min-w-40 flex-1 text-[13px] disabled:opacity-60")}
                    />
                    <span className="flex items-center">
                      <IconButton
                        icon="arrowUp"
                        label={`Move panel ${i + 1} up`}
                        tone="plain"
                        small
                        disabled={locked || i === 0}
                        onClick={() => move(i, -1)}
                      />
                      <IconButton
                        icon="chevronDown"
                        label={`Move panel ${i + 1} down`}
                        tone="plain"
                        small
                        disabled={locked || i === panels.length - 1}
                        onClick={() => move(i, 1)}
                      />
                      <IconButton
                        icon="lock"
                        label={p.locked ? `Unlock panel ${i + 1}` : `Lock panel ${i + 1}`}
                        tone={p.locked ? "primary" : "plain"}
                        small
                        disabled={locked}
                        onClick={() => patch(p.id, { locked: !p.locked })}
                      />
                      <IconButton
                        icon="refresh"
                        label={`Plan panel ${i + 1} again`}
                        tone="plain"
                        small
                        disabled={locked || p.locked || dirty || regen.isPending}
                        title={dirty ? "Save your changes first" : undefined}
                        onClick={() => regen.mutate(p.id, { onError: fail })}
                      />
                      <IconButton
                        icon="trash"
                        label={`Delete panel ${i + 1}`}
                        tone="plain"
                        small
                        disabled={locked || p.locked}
                        onClick={() => setPanels((all) => all.filter((x) => x.id !== p.id))}
                      />
                    </span>
                  </div>
                  {attached.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {attached.map((r) => (
                        <Chip
                          key={r.id}
                          color={C.violet}
                        >
                          <Icon
                            name="attach"
                            size={12}
                          />
                          {r.title}
                        </Chip>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        {!locked && (
          <Button
            icon="plus"
            onClick={addPanel}
            className="self-start"
          >
            Add panel
          </Button>
        )}
      </div>

      <Card className="h-fit gap-3 p-4 xl:sticky xl:top-4">
        <h2 className="text-[15px] font-bold">Review notes</h2>
        {board.notes.length === 0 && (
          <p className="text-[13px] text-t3">
            No notes yet. Leave feedback here before approving, for example which panel needs a
            different camera.
          </p>
        )}
        {board.notes.map((n, i) => (
          <div
            key={i}
            className="flex flex-col gap-1 rounded-xl bg-s2 p-3"
          >
            <span className="text-xs text-t3">
              {n.by} · {when(n.at)}
            </span>
            <span className="text-[13px]">{n.text}</span>
          </div>
        ))}
        <form
          onSubmit={sendNote}
          className="flex flex-col gap-2"
        >
          <textarea
            aria-label="Review note"
            placeholder="Add a note for the team"
            value={note}
            rows={2}
            onChange={(e) => setNote(e.target.value)}
            className={cn(control, "resize-none py-2.5")}
          />
          <Button
            size="sm"
            icon="send"
            disabled={!note.trim() || addNote.isPending}
          >
            Add note
          </Button>
        </form>
      </Card>
    </div>
  );
}
