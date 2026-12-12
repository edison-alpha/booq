"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useShort } from "@/lib/api/hooks";
import { PLATFORMS, type Platform, type ScriptBeat } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { C, SERIES_COLOR } from "@/lib/pipeline-meta";
import { Button, IconButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Segmented } from "@/components/tabs/segmented";
import { Avatar } from "@/components/avatar/avatar";
import { Card } from "@/components/card/card";
import { Chip } from "@/components/badge/chip";
import { PageHead } from "@/components/layout/page-head";
import { ProgressBar } from "@/components/progress/progress-bar";
import type { IconName } from "@/lib/icons";
import { Select } from "@/components/select/select";
import {
  LENGTHS,
  MODELS,
  QUICK,
  SHOT_RANGES,
  SCRIPT_VIEWS,
  STEPS,
  type Step,
  SOURCES,
  TABS,
  TONES,
  field,
  label,
} from "@/modules/Script/utils/constant";
import type { Comment, Version } from "@/modules/Script/@types/type";
import { wordsOf } from "@/modules/Script/utils/helpers";
import { StoryboardTab } from "@/modules/Script/components/storyboard";
import { ReferencesTab } from "@/modules/Script/components/references";
import { AudioTab } from "@/modules/Script/components/audio";
import { FlowRail, ProduceStep, StepNav } from "@/modules/Script/components/flow";
import { useStoryboard } from "@/lib/api/studio";
import { REVIEW_LABEL, clock } from "@/modules/Script/utils/studio";

export function Loaded({
  short,
  shorts,
  onPick,
  tab,
  setTab,
}: {
  short: NonNullable<ReturnType<typeof useShort>["data"]>;
  shorts: { id: string; title: string }[];
  onPick: (id: string) => void;
  tab: (typeof TABS)[number];
  setTab: (t: (typeof TABS)[number]) => void;
}) {
  const [beats, setBeats] = useState<ScriptBeat[]>(short.script);
  const [versions, setVersions] = useState<Version[]>([
    { v: 2, by: "Claude", w: "14:18", beats: short.script },
    { v: 1, by: "Claude", w: "13:40", beats: short.script.map((b) => ({ ...b })) },
  ]);
  const [comments, setComments] = useState<Comment[]>(
    short.id === "S-108"
      ? [
          {
            a: "Dewi",
            on: "Beat 3",
            w: "13:52",
            t: "Can we say 28 °C and 82 °F? Half our TikTok viewers are in the US.",
            fix: [
              2,
              "Keep the warm side at 28 °C (82 °F) and check it with a probe thermometer, not the stick-on kind.",
            ],
          },
        ]
      : [],
  );
  const [sources, setSources] = useState(SOURCES);
  const [platforms, setPlatforms] = useState<Platform[]>(short.platforms);
  const [series, setSeries] = useState(short.series ?? "");
  const [topic, setTopic] = useState(short.title);
  const [len, setLen] = useState("45s");
  const [tone, setTone] = useState(TONES[0]);
  const [model, setModel] = useState(MODELS[0][0]);
  const [busy, setBusy] = useState(false);
  const board = useStoryboard(short.id);
  const [ask, setAsk] = useState("");
  const [cmText, setCmText] = useState("");

  const hooks = useMemo(
    () =>
      [
        [short.script[0]?.text ?? "", 71],
        [`Is your ${short.title.split(":")[0].toLowerCase()} trying to tell you something?`, 66],
        ["One cheap fix changed everything.", 62],
      ] as [string, number][],
    [short],
  );
  const words = wordsOf(beats);
  const secs = Math.round(words / 3.4);

  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => {
      setBusy(false);
      toast.success("Claude finished the update.");
    }, 1800);
    return () => clearTimeout(t);
  }, [busy]);

  const edit = (i: number, text: string) =>
    setBeats((b) => b.map((x, k) => (k === i ? { ...x, text } : x)));
  const runAsk = (text: string) => {
    if (!text.trim()) return;
    setBusy(true);
    if (text === "Shorter")
      setBeats((b) =>
        b.map((x) => ({
          ...x,
          text: x.text
            .split(/(?<=[.!?])\s+/)
            .slice(0, 2)
            .join(" "),
        })),
      );
    setAsk("");
    toast(`Asked ${model.split(" ")[0]}: ${text}`);
  };
  const open = comments.filter((c) => !c.done);

  const inScript = (SCRIPT_VIEWS as readonly string[]).includes(tab);
  const step: Step = inScript ? "Draft" : (tab as Step);
  const tabs = (
    <Segmented
      label="Script views"
      value={tab}
      onChange={setTab}
      options={[
        { value: "Draft", label: "Draft" },
        { value: "Versions", label: `Versions ${versions.length}` },
        { value: "Comments", label: `Comments ${comments.length}` },
      ]}
    />
  );

  return (
    <>
      <PageHead
        title={`Script: ${short.title}`}
        subtitle={`Draft v${versions[0].v} by Claude · ${words} words · about ${secs} seconds read aloud · last edit by Arya ${versions[0].w}`}
        actions={
          <>
            {tabs}
            <Select
              label="Short"
              value={short.id}
              onChange={onPick}
              className="max-w-64"
              options={shorts.map((s) => ({
                value: s.id,
                label: `Short: ${s.title.slice(0, 22)}`,
              }))}
            />
            <Button
              icon="refresh"
              onClick={() => runAsk("Regenerate")}
            >
              Regenerate
            </Button>
          </>
        }
      />

      <FlowRail
        shortId={short.id}
        beats={beats}
        step={step}
        onStep={(x) => setTab(x)}
      />
      {tab === "References" && (
        <>
          <ReferencesTab shortId={short.id} />
          <StepNav
            step="References"
            onStep={(x) => setTab(x)}
          />
        </>
      )}
      {tab === "Storyboard" && (
        <>
          <StoryboardTab
            shortId={short.id}
            targetSec={short.lengthSec}
          />
          <StepNav
            step="Storyboard"
            onStep={(x) => setTab(x)}
          />
        </>
      )}
      {tab === "Audio" && (
        <>
          <AudioTab
            shortId={short.id}
            beats={beats}
          />
          <StepNav
            step="Audio"
            onStep={(x) => setTab(x)}
          />
        </>
      )}
      {tab === "Produce" && (
        <>
          <ProduceStep
            shortId={short.id}
            beats={beats}
            onStep={(x) => setTab(x)}
          />
          <StepNav
            step="Produce"
            onStep={(x) => setTab(x)}
          />
        </>
      )}
      {inScript && (
        <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)_320px]">
          <Card>
            <h2 className="text-[15px] font-bold">Brief</h2>
            <div className={field}>
              <label
                htmlFor="topic"
                className={label}
              >
                Topic
              </label>
              <div className="flex h-11 items-center gap-2.5 rounded-xl bg-s2 px-3.5">
                <Icon
                  name="doc"
                  size={16}
                  className="text-t3"
                />
                <input
                  id="topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
              </div>
            </div>
            <div className={field}>
              <label
                htmlFor="series"
                className={label}
              >
                Series
              </label>
              <Select
                id="series"
                variant="field"
                label="Series"
                value={series}
                onChange={setSeries}
                options={Object.keys(SERIES_COLOR)}
              />
            </div>
            <div className={field}>
              <span className={label}>Platforms</span>
              <div className="flex flex-wrap gap-1.5">
                {PLATFORMS.map((p) => {
                  const on = platforms.includes(p);
                  return (
                    <button
                      key={p}
                      aria-pressed={on}
                      onClick={() =>
                        setPlatforms(on ? platforms.filter((x) => x !== p) : [...platforms, p])
                      }
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium",
                        on ? "bg-blue/20 text-blue2" : "bg-s2 text-t2 hover:bg-s3",
                      )}
                    >
                      <PlatformLogos
                        platforms={[p]}
                        size={14}
                      />
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className={field}>
              <span className={label}>Length</span>
              <Segmented
                label="Length"
                value={len}
                onChange={setLen}
                options={LENGTHS.map((l) => ({ value: l, label: l }))}
              />
            </div>
            <div className={field}>
              <label
                htmlFor="tone"
                className={label}
              >
                Tone
              </label>
              <Select
                id="tone"
                variant="field"
                label="Tone"
                value={tone}
                onChange={setTone}
                options={TONES}
              />
            </div>
            <div className={field}>
              <span className={label}>Model</span>
              {MODELS.map(([n, lg, d]) => (
                <button
                  key={n}
                  aria-pressed={model === n}
                  onClick={() => setModel(n)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl p-3 text-left",
                    model === n ? "bg-blue/15 ring-1 ring-blue" : "bg-s2 hover:bg-s3",
                  )}
                >
                  <Logo
                    name={lg}
                    size={20}
                  />
                  <span className="flex flex-1 flex-col">
                    <b className="text-[13px]">{n}</b>
                    <span className="text-xs text-t3">{d}</span>
                  </span>
                  {model === n && (
                    <Icon
                      name="check"
                      size={16}
                      className="text-blue2"
                    />
                  )}
                </button>
              ))}
            </div>
            <div className={field}>
              <span className={label}>Sources</span>
              {sources.map(([lg, name], i) => (
                <div
                  key={name}
                  className="flex items-center gap-2.5 rounded-xl bg-s2 px-3 py-2"
                >
                  <Logo
                    name={lg}
                    size={16}
                  />
                  <span className="flex-1 truncate text-[13px]">{name}</span>
                  <IconButton
                    icon="close"
                    label={`Remove ${name}`}
                    tone="plain"
                    small
                    onClick={() => setSources(sources.filter((_, k) => k !== i))}
                  />
                </div>
              ))}
              <button
                onClick={() => {
                  setSources([...sources, ["GoogleDrive", `Source ${sources.length + 1}.pdf`]]);
                  toast.success("Source added.");
                }}
                className="flex items-center gap-2 rounded-lg px-1 py-1.5 text-[13px] text-t2 hover:text-t1"
              >
                <Icon
                  name="plus"
                  size={15}
                />
                Add source
              </button>
            </div>
          </Card>

          <Card>
            {tab === "Draft" && (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["type", "jobs", "wand", "mic"] as IconName[]).map((ic) => (
                    <IconButton
                      key={ic}
                      icon={ic}
                      label={`Tool ${ic}`}
                      tone="plain"
                      small
                      onClick={() => toast(`${ic} tool is applied to the selected beat.`)}
                    />
                  ))}
                  <span className="flex-1" />
                  <Chip>{words} words</Chip>
                  <Chip>0:{String(secs).padStart(2, "0")} read</Chip>
                  <Chip color={C.green}>Brand voice 92%</Chip>
                </div>
                {busy && (
                  <div className="flex items-center gap-3 rounded-xl bg-s2 p-3 text-[13px]">
                    <Icon
                      name="wand"
                      size={16}
                      className="text-blue2"
                    />
                    <span className="flex-1">Claude is writing…</span>
                    <div className="w-32">
                      <ProgressBar
                        value={0.6}
                        height={4}
                      />
                    </div>
                  </div>
                )}
                {beats.map((b, k) => (
                  <div
                    key={k}
                    className="flex flex-col gap-2.5"
                  >
                    <div
                      className={cn(
                        "flex flex-col gap-2 rounded-xl bg-s2 p-3.5",
                        k === 0 && "ring-1 ring-blue/50",
                      )}
                    >
                      <div className="flex items-center gap-2 text-xs text-t3">
                        <Chip
                          color={b.kind === "Hook" ? C.blue : b.kind === "CTA" ? C.green : C.gray}
                        >
                          {b.kind}
                        </Chip>
                        <span className="font-mono">{b.at}</span>
                        <span className="flex-1" />
                        <span>Shots {SHOT_RANGES[Math.min(k, 4)].join(" to ")}</span>
                      </div>
                      <textarea
                        aria-label={`${b.kind} text`}
                        value={b.text}
                        rows={Math.max(2, Math.ceil(b.text.length / 70))}
                        onChange={(e) => edit(k, e.target.value)}
                        spellCheck={false}
                        className="w-full resize-none bg-transparent text-sm leading-relaxed outline-none"
                      />
                    </div>
                    {k === 0 && (
                      <div className="flex flex-col gap-1 rounded-xl bg-s2/60 p-3">
                        <div className="flex items-center gap-2 text-[13px]">
                          <Icon
                            name="wand"
                            size={16}
                            className="text-blue2"
                          />
                          <b className="flex-1">Hook options from Claude</b>
                          <span className="text-xs text-t3">Predicted 3s hold</span>
                        </div>
                        {hooks.map(([h, pct], i) => {
                          const on = b.text === h;
                          return (
                            <button
                              key={i}
                              onClick={() => edit(0, h)}
                              className={cn(
                                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-s3",
                                on && "bg-s3",
                              )}
                            >
                              <Icon
                                name={on ? "check" : "plus"}
                                size={15}
                              />
                              <span className="flex-1">{h}</span>
                              <Chip color={on ? C.green : C.gray}>{pct}%</Chip>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
                {open.map((c) => {
                  const i = comments.indexOf(c);
                  return (
                    <div
                      key={i}
                      className="flex flex-col gap-2 rounded-xl bg-s2 p-3.5"
                    >
                      <div className="flex items-center gap-2 text-[13px]">
                        <Avatar
                          name={c.a}
                          size={26}
                        />
                        <b>{c.a}</b>
                        <span className="text-xs text-t3">
                          on {c.on} · {c.w}
                        </span>
                      </div>
                      <span className="text-[13px]">{c.t}</span>
                      <div className="flex gap-2">
                        {c.fix && (
                          <Button
                            size="sm"
                            variant="quiet"
                            icon="check"
                            onClick={() => {
                              edit(c.fix![0], c.fix![1]);
                              setComments(
                                comments.map((x, k) => (k === i ? { ...x, done: true } : x)),
                              );
                              toast.success("Suggestion applied.");
                            }}
                          >
                            Apply suggestion
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="quiet"
                          onClick={() =>
                            setComments(
                              comments.map((x, k) => (k === i ? { ...x, done: true } : x)),
                            )
                          }
                        >
                          Resolve
                        </Button>
                      </div>
                    </div>
                  );
                })}
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    runAsk(ask);
                  }}
                  className="flex items-center gap-2.5 rounded-full bg-s2 py-1.5 pl-4 pr-1.5"
                >
                  <Icon
                    name="wand"
                    size={16}
                    className="text-blue2"
                  />
                  <input
                    value={ask}
                    onChange={(e) => setAsk(e.target.value)}
                    placeholder="Ask Claude to rewrite, shorten or translate a part"
                    aria-label="Ask Claude"
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                  <span className="hidden text-xs text-t3 sm:inline">{model}</span>
                  <button
                    aria-label="Send"
                    className="grid size-9 place-items-center rounded-full bg-blue text-white hover:brightness-110"
                  >
                    <Icon
                      name="send"
                      size={16}
                    />
                  </button>
                </form>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK.map((t) => (
                    <Button
                      key={t}
                      size="sm"
                      onClick={() => runAsk(t)}
                    >
                      {t}
                    </Button>
                  ))}
                </div>
              </>
            )}
            {tab === "Versions" && (
              <div className="flex flex-col gap-2.5">
                {versions.map((v, i) => (
                  <div
                    key={v.v}
                    className="flex items-center gap-3 rounded-xl bg-s2 p-3"
                  >
                    <span className="grid size-[34px] place-items-center rounded-xl bg-s3 text-xs font-bold">
                      v{v.v}
                    </span>
                    <div className="flex flex-1 flex-col">
                      <b className="text-[13px]">
                        Version {v.v}
                        {i === 0 ? " · current" : ""}
                      </b>
                      <span className="text-xs text-t3">
                        {v.by} · {v.w}
                      </span>
                    </div>
                    {i ? (
                      <Button
                        size="sm"
                        icon="undo"
                        onClick={() => {
                          setBeats(v.beats);
                          setVersions([
                            { ...v, v: versions[0].v + 1, w: "now", by: "Arya" },
                            ...versions,
                          ]);
                          toast.success(`Restored v${v.v} as a new version.`);
                        }}
                      >
                        Restore
                      </Button>
                    ) : (
                      <Chip color={C.green}>Current</Chip>
                    )}
                  </div>
                ))}
              </div>
            )}
            {tab === "Comments" && (
              <div className="flex flex-col gap-2.5">
                {comments.map((c, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex flex-col gap-1.5 rounded-xl bg-s2 p-3.5",
                      c.done && "opacity-55",
                    )}
                  >
                    <div className="flex items-center gap-2 text-[13px]">
                      <Avatar
                        name={c.a}
                        size={24}
                      />
                      <b>{c.a}</b>
                      <span className="text-xs text-t3">
                        on {c.on} · {c.w}
                      </span>
                      <span className="flex-1" />
                      {c.done && <Chip color={C.green}>Resolved</Chip>}
                    </div>
                    <span className="text-[13px]">{c.t}</span>
                  </div>
                ))}
                {comments.length === 0 && (
                  <span className="text-[13px] text-t3">No comments yet.</span>
                )}
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    if (!cmText.trim()) return;
                    setComments([
                      ...comments,
                      { a: "Arya", on: "Draft", w: "now", t: cmText.trim() },
                    ]);
                    setCmText("");
                  }}
                  className="flex items-center gap-2.5 rounded-full bg-s2 py-1.5 pl-4 pr-1.5"
                >
                  <input
                    value={cmText}
                    onChange={(e) => setCmText(e.target.value)}
                    placeholder="Add a comment for the team"
                    aria-label="Comment"
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                  <button
                    aria-label="Send"
                    className="grid size-9 place-items-center rounded-full bg-blue text-white hover:brightness-110"
                  >
                    <Icon
                      name="send"
                      size={16}
                    />
                  </button>
                </form>
              </div>
            )}
          </Card>

          <Card>
            <div className="flex items-center gap-2">
              <h2 className="flex-1 text-[15px] font-bold">Storyboard</h2>
              {board.data && board.data.version > 0 && (
                <Chip color={REVIEW_LABEL[board.data.status].color}>
                  {REVIEW_LABEL[board.data.status].label}
                </Chip>
              )}
            </div>
            {board.isPending && <span className="text-[13px] text-t3">Loading storyboard…</span>}
            {board.isError && (
              <span className="text-[13px] text-red">
                Could not load the storyboard. {board.error.message}
              </span>
            )}
            {board.data && board.data.version === 0 && (
              <span className="text-[13px] text-t2">
                No storyboard yet. Plan one from this script, then review it panel by panel.
              </span>
            )}
            {board.data && board.data.version > 0 && (
              <span className="text-[13px] text-t2">
                v{board.data.version} · {board.data.panels.length} panels ·{" "}
                {clock(board.data.panels.reduce((n, p) => n + p.durationMs, 0))} total
              </span>
            )}
            <Button
              variant="primary"
              icon="attach"
              onClick={() => setTab("References")}
            >
              Next: references
            </Button>
            <Button
              icon="copy"
              onClick={() => toast.success("Saved as a template.")}
            >
              Save as template
            </Button>
          </Card>
        </div>
      )}
    </>
  );
}
