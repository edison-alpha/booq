"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useCreateJobSimple } from "@/lib/api/hooks";
import { useAssetLink } from "@/lib/api/connect";
import { useAudioActions, useAudioPlan, useStoryboard, useVoices } from "@/lib/api/studio";
import {
  AUDIO_LANGUAGES,
  type AudioLanguage,
  type AudioPlan,
  type ScriptBeat,
  type SfxCue,
  type VoiceProvider,
} from "@/lib/api/types";
import { C } from "@/lib/pipeline-meta";
import { Button, IconButton } from "@/components/button/button";
import { Chip } from "@/components/badge/chip";
import { Card } from "@/components/card/card";
import { ErrorState } from "@/components/empty/error-state";
import { TextArea, TextInput } from "@/components/input/text-input";
import { Skeleton } from "@/components/loading/skeleton";
import { Select } from "@/components/select/select";
import { Segmented } from "@/components/tabs/segmented";
import { Toggle } from "@/components/toggle/toggle";
import { field, label } from "@/modules/Script/utils/constant";
import { secs } from "@/modules/Script/utils/studio";

const PROVIDERS = [
  { value: "elevenlabs", label: "ElevenLabs" },
  { value: "free", label: "Free" },
] as const;

/** Plays a stored audio file. The link is short-lived, so it is asked for when the player is shown. */
function AudioPlayer({ assetId, name }: { assetId: string; name: string }) {
  const link = useAssetLink(assetId);
  if (link.isPending) return <span className="text-xs text-t3">Loading the audio…</span>;
  if (link.error)
    return (
      <span
        role="alert"
        className="text-xs text-red"
      >
        {link.error.message}
      </span>
    );
  return (
    <audio
      controls
      preload="metadata"
      src={link.data.url}
      aria-label={name}
      className="h-10 w-full"
    />
  );
}

const fail = (e: Error) => toast.error(e.message);

export function AudioTab({ shortId, beats }: { shortId: string; beats: ScriptBeat[] }) {
  const plan = useAudioPlan(shortId);
  if (plan.isError)
    return (
      <ErrorState
        message={plan.error.message}
        onRetry={() => plan.refetch()}
      />
    );
  if (!plan.data) return <Skeleton className="h-96" />;
  return (
    <Plan
      plan={plan.data}
      shortId={shortId}
      beats={beats}
    />
  );
}

function Plan({ plan, shortId, beats }: { plan: AudioPlan; shortId: string; beats: ScriptBeat[] }) {
  const voices = useVoices();
  const act = useAudioActions(shortId);
  const createJob = useCreateJobSimple();

  const list = voices.data?.data ?? [];
  const usable = list.filter(
    (v) => v.provider === plan.provider && v.languages.includes(plan.language),
  );
  const hasScript = beats.some((b) => b.text.trim());
  const vo = plan.voiceover;
  const pendingSfx = plan.sfx.filter((c) => c.status !== "ready").length;

  const update = (v: Parameters<typeof act.update.mutate>[0]) =>
    act.update.mutate(v, { onError: fail });

  const create = (force: boolean) =>
    act.generateAudio.mutate(
      { force },
      {
        onSuccess: () => toast.success("Audio is ready. The video will use it as it is."),
        onError: fail,
      },
    );

  const startDub = () =>
    createJob.mutate(
      { type: "voice_over", shortId },
      {
        onSuccess: (j) =>
          toast.success(`Job ${j.id} started. It voices the script in ${plan.dub.language}.`),
        onError: fail,
      },
    );

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4">
        <Card className="gap-3 p-4">
          <h2 className="text-[15px] font-bold">Voice-over</h2>
          <Segmented
            label="Voice provider"
            value={plan.provider}
            onChange={(v: VoiceProvider) => update({ provider: v })}
            options={PROVIDERS}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className={field}>
              <span className={label}>Narration language</span>
              <Select
                label="Narration language"
                variant="field"
                className="h-9 text-[13px]"
                value={plan.language}
                options={AUDIO_LANGUAGES}
                onChange={(v) => update({ language: v as AudioLanguage })}
              />
            </div>
            <div className={field}>
              <span className={label}>Voice</span>
              <Select
                label="Voice"
                variant="field"
                className="h-9 text-[13px]"
                value={plan.voiceId ?? ""}
                placeholder={voices.isPending ? "Loading voices…" : "No voice for this language"}
                options={usable.map((v) => ({ value: v.id, label: `${v.name} · ${v.style}` }))}
                onChange={(v) => update({ voiceId: v })}
              />
            </div>
          </div>
          {!voices.isPending && usable.length === 0 && (
            <p className="text-[13px] text-t2">
              {plan.provider === "free"
                ? "The free voices cover Indonesian and English. Pick one of those languages, or switch to ElevenLabs."
                : "No ElevenLabs voice matches this language yet."}
            </p>
          )}
          <div className="flex flex-col gap-2.5 rounded-xl bg-s2 p-3.5">
            {vo ? (
              <>
                <div className="flex items-center gap-2 text-[13px]">
                  <b className="flex-1">Voice-over{vo.duration ? ` · ${vo.duration}` : ""}</b>
                  <Chip color={vo.current ? C.green : C.amber}>
                    {vo.current ? "Up to date" : "Out of date"}
                  </Chip>
                </div>
                <AudioPlayer
                  assetId={vo.assetId}
                  name="Voice-over"
                />
                {!vo.current && (
                  <p className="text-xs text-amber">
                    The script or the voice changed after this was made. Create it again to match,
                    or the video keeps this version.
                  </p>
                )}
              </>
            ) : (
              <span className="text-[13px] text-t2">
                No voice-over yet. Create it here, listen to it, and the video reuses it instead of
                generating it again.
              </span>
            )}
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant={vo ? undefined : "primary"}
                icon="mic"
                disabled={act.generateAudio.isPending || !plan.voiceId || !hasScript}
                onClick={() => create(Boolean(vo))}
              >
                {act.generateAudio.isPending
                  ? "Creating the audio…"
                  : vo
                    ? "Create it again"
                    : pendingSfx
                      ? "Create voice-over and sound effects"
                      : "Create voice-over"}
              </Button>
              {vo && pendingSfx > 0 && !act.generateAudio.isPending && (
                <Button
                  icon="wand"
                  onClick={() => create(false)}
                >
                  Create {pendingSfx} missing sound {pendingSfx === 1 ? "effect" : "effects"}
                </Button>
              )}
              <span className="min-w-0 flex-1 text-xs text-t3">
                {!hasScript
                  ? "Write the script first."
                  : !plan.voiceId
                    ? "Pick a voice first."
                    : plan.provider === "elevenlabs"
                      ? "Made with ElevenLabs. Sound effects are made in the same step."
                      : "Made with the open-source voice on the server."}
              </span>
            </div>
          </div>
        </Card>

        <Card className="gap-3 p-4">
          <div className="flex items-center gap-3">
            <h2 className="flex-1 text-[15px] font-bold">Dubbing</h2>
            <Toggle
              label="Dub into another language"
              checked={plan.dub.enabled}
              onChange={(v) => update({ dub: { enabled: v } })}
            />
          </div>
          <p className="text-[13px] text-t2">
            Translates the script and voices it in a second language. The original narration stays
            as its own track.
          </p>
          {plan.dub.enabled && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className={field}>
                  <span className={label}>Dub language</span>
                  <Select
                    label="Dub language"
                    variant="field"
                    className="h-9 text-[13px]"
                    value={plan.dub.language}
                    options={AUDIO_LANGUAGES.filter((l) => l !== plan.language)}
                    onChange={(v) => update({ dub: { language: v as AudioLanguage } })}
                  />
                </div>
                <div className={field}>
                  <span className={label}>Dub with</span>
                  <Segmented
                    label="Dub provider"
                    value={plan.dub.provider}
                    onChange={(v: VoiceProvider) => update({ dub: { provider: v } })}
                    options={PROVIDERS}
                  />
                </div>
              </div>
              {plan.dub.provider === "free" &&
                !["Indonesian", "English"].includes(plan.dub.language) && (
                  <p className="text-[13px] text-amber">
                    The free voices only speak Indonesian and English. Use ElevenLabs for{" "}
                    {plan.dub.language}.
                  </p>
                )}
              <Button
                variant="primary"
                icon="mic"
                onClick={startDub}
                disabled={
                  createJob.isPending ||
                  (plan.dub.provider === "free" &&
                    !["Indonesian", "English"].includes(plan.dub.language))
                }
              >
                Create dub in {plan.dub.language}
              </Button>
            </>
          )}
        </Card>
      </div>

      <Sfx
        plan={plan}
        shortId={shortId}
      />
    </div>
  );
}

const STATUS: Record<SfxCue["status"], { label: string; color: string }> = {
  idea: { label: "Not generated", color: C.gray },
  generating: { label: "Generating", color: C.amber },
  ready: { label: "Ready", color: C.green },
  failed: { label: "Failed", color: C.red },
};

function Sfx({ plan, shortId }: { plan: AudioPlan; shortId: string }) {
  const act = useAudioActions(shortId);
  const board = useStoryboard(shortId);
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [at, setAt] = useState("0");
  const [panelId, setPanelId] = useState("");
  const panels = board.data?.panels ?? [];

  const add = (e: FormEvent) => {
    e.preventDefault();
    act.addSfx.mutate(
      { label: name, prompt, atMs: Math.round(Number(at) * 1000), panelId: panelId || null },
      {
        onSuccess: () => {
          setName("");
          setPrompt("");
        },
        onError: fail,
      },
    );
  };

  return (
    <Card className="h-fit min-w-0 gap-3 p-4">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-[15px] font-bold">Sound effects</h2>
        <Chip color={C.blue}>ElevenLabs</Chip>
      </div>
      <p className="text-[13px] text-t2">
        Describe each sound and when it plays. Generated files are saved to the Sound effects folder
        in Assets.
      </p>
      <form
        onSubmit={add}
        className="flex flex-col gap-3 rounded-xl bg-s2 p-3.5"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={field}>
            <label
              htmlFor="sfx-name"
              className={label}
            >
              Name
            </label>
            <TextInput
              id="sfx-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Latch click"
              className="h-9 bg-s1 text-[13px]"
            />
          </div>
          <div className={field}>
            <label
              htmlFor="sfx-at"
              className={label}
            >
              Plays at (seconds)
            </label>
            <TextInput
              id="sfx-at"
              type="number"
              min={0}
              step={0.1}
              value={at}
              onChange={(e) => setAt(e.target.value)}
              className="h-9 bg-s1 text-[13px]"
            />
          </div>
        </div>
        <div className={field}>
          <label
            htmlFor="sfx-prompt"
            className={label}
          >
            Describe the sound
          </label>
          <TextArea
            id="sfx-prompt"
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Small plastic latch snapping shut, dry, close to the microphone"
            className="bg-s1 py-2 text-[13px]"
          />
        </div>
        <div className={field}>
          <span className={label}>Panel (optional)</span>
          <Select
            label="Sound effect panel"
            variant="field"
            className="h-9 text-[13px]"
            value={panelId}
            placeholder="Whole video"
            options={[
              { value: "", label: "Whole video" },
              ...panels.map((p, i) => ({
                value: p.id,
                label: `Panel ${i + 1} · ${p.beat} · ${secs(p.durationMs)}`,
              })),
            ]}
            onChange={setPanelId}
          />
        </div>
        <Button
          variant="primary"
          icon="plus"
          disabled={act.addSfx.isPending}
        >
          Add sound effect
        </Button>
      </form>

      {plan.sfx.length === 0 && <p className="text-[13px] text-t3">No sound effects yet.</p>}
      {plan.sfx.map((c) => {
        const s = STATUS[c.status];
        const panelNo = panels.findIndex((p) => p.id === c.panelId) + 1;
        return (
          <div
            key={c.id}
            className="flex flex-col gap-1.5 rounded-xl bg-s2 p-3.5"
          >
            <div className="flex items-center gap-2">
              <b className="min-w-0 flex-1 truncate text-[13px]">{c.label}</b>
              <Chip color={s.color}>{s.label}</Chip>
              <IconButton
                icon="trash"
                label={`Remove ${c.label}`}
                tone="plain"
                small
                onClick={() => act.removeSfx.mutate(c.id, { onError: fail })}
              />
            </div>
            <span className="text-xs text-t3">
              at {secs(c.atMs)}
              {panelNo > 0 && ` · panel ${panelNo}`}
            </span>
            <span className="text-[13px] text-t2">{c.prompt}</span>
            {c.status === "ready" && c.assetId && (
              <AudioPlayer
                assetId={c.assetId}
                name={c.label}
              />
            )}
            {c.error && (
              <span
                role="alert"
                className="text-xs text-red"
              >
                {c.error}
              </span>
            )}
            <div className="flex items-center gap-2.5">
              {c.status !== "ready" && (
                <Button
                  size="sm"
                  icon="wand"
                  disabled={act.generateSfx.isPending}
                  onClick={() =>
                    act.generateSfx.mutate(c.id, {
                      onSuccess: () => toast.success(`${c.label} generated.`),
                      onError: fail,
                    })
                  }
                >
                  Generate
                </Button>
              )}
              {c.assetId && (
                <Link
                  href={`/assets/${c.assetId}`}
                  className="text-[13px] text-blue hover:underline"
                >
                  Open in Assets
                </Link>
              )}
            </div>
          </div>
        );
      })}
    </Card>
  );
}
