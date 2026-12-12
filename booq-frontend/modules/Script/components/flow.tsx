"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useCreateJobSimple } from "@/lib/api/hooks";
import { downloadAssets, useShortVideo } from "@/lib/api/connect";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";
import { Select } from "@/components/select/select";
import {
  useAudioPlan,
  useImageModels,
  useProducePlan,
  useReferences,
  useSetEngine,
  useStoryboard,
  useVoices,
} from "@/lib/api/studio";
import { VIDEO_ENGINES, type ScriptBeat, type VideoEngine } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { Icon } from "@/components/icon/icon";
import type { IconName } from "@/lib/icons";
import { STEPS, type Step } from "@/modules/Script/utils/constant";
import { REVIEW_LABEL } from "@/modules/Script/utils/studio";

type Check = { id: Step; label: string; detail: string; ok: boolean; needed: boolean };

/** Everything the five steps know, read once so the rail and the Produce step agree. */
function useFlow(shortId: string, beats: ScriptBeat[]) {
  const board = useStoryboard(shortId);
  const refs = useReferences(shortId);
  const audio = useAudioPlan(shortId);
  const voices = useVoices();

  const b = board.data;
  const voice = voices.data?.data.find((v) => v.id === audio.data?.voiceId);
  const sfx = audio.data?.sfx ?? [];
  const sfxReady = sfx.filter((c) => c.status === "ready").length;
  const refCount = refs.data?.data.length ?? 0;

  const checks: Check[] = [
    {
      id: "Draft",
      label: "Script",
      detail: beats.length ? `${beats.length} beats` : "Write the script first",
      ok: beats.length > 0,
      needed: true,
    },
    {
      id: "References",
      label: "References",
      detail: refCount ? `${refCount} added` : "None added, optional",
      ok: refCount > 0,
      needed: false,
    },
    {
      id: "Storyboard",
      label: "Storyboard",
      detail: !b
        ? "Loading"
        : b.version === 0
          ? "Not planned yet"
          : `v${b.version} ${REVIEW_LABEL[b.status].label.toLowerCase()}`,
      ok: b?.status === "approved",
      needed: true,
    },
    {
      id: "Audio",
      label: "Audio",
      detail: !voice
        ? "Optional. Without a voice the video has no narration"
        : `${voice.name}${audio.data?.dub.enabled ? `, dub ${audio.data.dub.language}` : ""}${sfx.length ? `, ${sfxReady}/${sfx.length} effects` : ""}`,
      ok: Boolean(voice),
      needed: false,
    },
  ];
  return { checks, ready: checks.every((c) => c.ok || !c.needed), loading: board.isPending };
}

export function FlowRail({
  shortId,
  beats,
  step,
  onStep,
}: {
  shortId: string;
  beats: ScriptBeat[];
  step: Step;
  onStep: (s: Step) => void;
}) {
  const { checks, ready } = useFlow(shortId, beats);
  return (
    <nav aria-label="Video steps">
      <ol className="flex gap-1 overflow-x-auto rounded-2xl bg-s1 p-1.5">
        {STEPS.map((s, i) => {
          const c = checks.find((x) => x.id === s.id);
          const active = s.id === step;
          const done = c?.ok ?? false;
          return (
            <li
              key={s.id}
              className="min-w-[148px] flex-1"
            >
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => onStep(s.id)}
                className={cn(
                  "flex h-11 w-full items-center gap-2.5 rounded-xl px-2.5 text-left transition",
                  active ? "bg-s3" : "hover:bg-s2",
                )}
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                    done
                      ? "bg-green/20 text-green"
                      : active
                        ? "bg-blue text-white"
                        : "bg-s3 text-t2",
                  )}
                >
                  {done ? (
                    <Icon
                      name="check"
                      size={14}
                    />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="flex min-w-0 flex-col leading-tight">
                  <b className="text-[13px]">{s.label}</b>
                  <span className="truncate text-[11px] text-t3">
                    {c ? c.detail : ready ? "Ready to start" : "Needs the steps before it"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Back and Next at the foot of a step, so the order is always one click away. */
export function StepNav({
  step,
  onStep,
  nextDisabled,
  nextHint,
}: {
  step: Step;
  onStep: (s: Step) => void;
  nextDisabled?: boolean;
  nextHint?: string;
}) {
  const i = STEPS.findIndex((s) => s.id === step);
  const prev = STEPS[i - 1];
  const next = STEPS[i + 1];
  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      {prev && (
        <Button
          icon="chevronLeft"
          onClick={() => onStep(prev.id)}
        >
          Back to {prev.label.toLowerCase()}
        </Button>
      )}
      <span className="flex-1" />
      {nextHint && <span className="text-xs text-t3">{nextHint}</span>}
      {next && (
        <Button
          variant="primary"
          icon={STEP_ICON[next.id]}
          disabled={nextDisabled}
          onClick={() => onStep(next.id)}
        >
          Next: {next.label.toLowerCase()}
        </Button>
      )}
    </div>
  );
}

const STEP_ICON: Record<Step, IconName> = {
  Draft: "script",
  References: "attach",
  Storyboard: "clapper",
  Audio: "mic",
  Produce: "film",
};

export function ProduceStep({
  shortId,
  beats,
  onStep,
}: {
  shortId: string;
  beats: ScriptBeat[];
  onStep: (s: Step) => void;
}) {
  const router = useRouter();
  const { checks, ready, loading } = useFlow(shortId, beats);
  const plan = useProducePlan(shortId);
  const setEngine = useSetEngine(shortId);
  const imageModels = useImageModels();
  const createJob = useCreateJobSimple();
  const engine = plan.data?.engine ?? "slides";
  const saved = plan.data?.imageModel ?? "";
  const [imageModel, setImageModel] = useState(saved);
  useEffect(() => setImageModel(saved), [saved]);
  const video = useShortVideo(shortId);

  const start = () =>
    setEngine
      .mutateAsync({ engine, imageModel: imageModel.trim() || undefined })
      .then(() =>
        createJob.mutate(
          { type: "create_video", shortId, engine },
          {
            onSuccess: (j) => {
              toast.success(`Job ${j.id} started.`);
              void video.refetch();
              router.push(`/jobs/${j.id}`);
            },
            onError: (e) => toast.error(e.message),
          },
        ),
      )
      .catch((e: Error) => toast.error(e.message));

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="gap-3 p-4">
        <h2 className="text-[15px] font-bold">Before rendering</h2>
        <ul className="flex flex-col gap-2">
          {checks.map((c) => (
            <li
              key={c.id}
              className="flex items-center gap-3 rounded-xl bg-s2 p-3"
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full",
                  c.ok
                    ? "bg-green/20 text-green"
                    : c.needed
                      ? "bg-red/15 text-red"
                      : "bg-s3 text-t3",
                )}
              >
                <Icon
                  name={c.ok ? "check" : c.needed ? "warning" : "info"}
                  size={15}
                />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="text-[13px]">{c.label}</b>
                <span className="text-xs text-t2">{c.detail}</span>
              </span>
              {!c.ok && (
                <Button
                  size="sm"
                  onClick={() => onStep(c.id)}
                >
                  {c.needed ? "Fix" : "Add"}
                </Button>
              )}
            </li>
          ))}
        </ul>
        {video.data?.url && video.data.assetId && (
          <div className="flex flex-col gap-2 rounded-xl bg-s2 p-3">
            <b className="text-[13px]">Latest video</b>
            <video
              src={video.data.url}
              controls
              preload="metadata"
              className="max-h-[420px] w-full rounded-lg bg-black"
            />
            <Button
              icon="download"
              onClick={() =>
                downloadAssets([video.data!.assetId!]).catch((e: Error) => toast.error(e.message))
              }
            >
              Download video
            </Button>
          </div>
        )}
        <p className="text-xs text-t3">
          A video is always rendered from the approved storyboard, the voice you chose and the
          references you attached. Change any of them and approve again before rendering.
        </p>
      </Card>

      <Card className="h-fit gap-3 p-4">
        <h2 className="text-[15px] font-bold">Video engine</h2>
        <div
          role="radiogroup"
          aria-label="Video engine"
          className="flex flex-col gap-2"
        >
          {VIDEO_ENGINES.map((e) => {
            const on = e.id === engine;
            return (
              <button
                key={e.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={setEngine.isPending}
                onClick={() =>
                  setEngine.mutate(
                    { engine: e.id as VideoEngine, imageModel: imageModel.trim() || undefined },
                    {
                      onError: (err) => toast.error(err.message),
                    },
                  )
                }
                className={cn(
                  "flex flex-col gap-0.5 rounded-xl bg-s2 p-3 text-left transition hover:bg-s3",
                  on && "ring-2 ring-blue",
                )}
              >
                <b className="text-[13px]">{e.name}</b>
                <span className="text-xs text-t2">{e.hint}</span>
              </button>
            );
          })}
        </div>
        {engine === "images" && (
          <Field
            label="Image model"
            htmlFor="image-model"
            hint="Used only for panels that have no picture yet. Pictures made in the Storyboard step are kept. Saved when you start the job."
          >
            {(imageModels.data?.data.length ?? 0) > 0 ? (
              <Select
                label="Image model"
                variant="field"
                value={imageModel}
                placeholder="Choose an image model"
                options={(imageModels.data?.data ?? []).map((m) => ({
                  value: m.id,
                  label: m.label,
                }))}
                onChange={setImageModel}
              />
            ) : (
              <TextInput
                id="image-model"
                value={imageModel}
                onChange={(e) => setImageModel(e.target.value)}
                placeholder={imageModels.isPending ? "Loading models…" : "Model name"}
              />
            )}
          </Field>
        )}
        <Button
          variant="primary"
          icon="film"
          disabled={!ready || loading || createJob.isPending}
          onClick={start}
        >
          Start video job
        </Button>
        {!ready && (
          <span className="text-xs text-t3">Finish the steps marked above to start rendering.</span>
        )}
      </Card>
    </div>
  );
}
