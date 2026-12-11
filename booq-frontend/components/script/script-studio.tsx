"use client";

import { useRouter } from "next/navigation";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useCreateJobSimple, useShort, useShorts } from "@/lib/api/hooks";
import { PLATFORMS, type Platform, type ScriptBeat } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { C, SERIES_COLOR } from "@/lib/pipeline-meta";
import { Button, IconButton } from "@/components/ui/button";
import { Icon, Logo, PlatformLogos } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/overlay";
import { Avatar, Card, Chip, PageHead, ProgressBar, Skeleton } from "@/components/ui/primitives";
import { ErrorState } from "@/components/ui/states";
import type { IconName } from "@/lib/icons";
import { Select } from "@/components/ui/select";

const TABS = ["Draft", "Versions", "Comments"] as const;
const LENGTHS = ["15s", "30s", "45s", "60s"];
const TONES = ["Calm expert, a little funny", "Friendly, Indonesian", "Funny, Gen Z", "Formal"];
const MODELS: [string, "Claude" | "OpenAI" | "Gemini", string][] = [
  ["Claude Opus", "Claude", "Best for voice and structure"],
  ["GPT-5", "OpenAI", "Fast, good at hooks"],
  ["Gemini 2.5 Pro", "Gemini", "Long context, good with sources"],
];
const SHOT_RANGES = [
  [1, 2],
  [3, 5],
  [6, 9],
  [10, 12],
  [13, 14],
];
const SHOT_PLAN: [number, string, string][] = [
  [1, "1.8s", "Close-up: lid slides open"],
  [3, "2.6s", "Wide: tank, glass lid gap"],
  [6, "3.0s", "Hands fit the latch lid"],
  [9, "4.4s", "Snake enters warm hide"],
  [12, "3.6s", "Lid closes, latch clicks"],
  [14, "3.0s", "Snake on branch, end card"],
];
const QUICK = ["Shorter", "Translate to English", "Make the hook a question", "More playful"];
const SOURCES: [Parameters<typeof Logo>[0]["name"], string][] = [
  ["Notion", "Reptile care notes"],
  ["GoogleDrive", "Bia brand voice.pdf"],
  ["YouTube", "Top 5 comments this week"],
];

type Comment = { a: string; on: string; w: string; t: string; fix?: [number, string]; done?: boolean };
type Version = { v: number; by: string; w: string; beats: ScriptBeat[] };

const wordsOf = (b: ScriptBeat[]) => b.reduce((n, x) => n + x.text.split(/\s+/).filter(Boolean).length, 0);
const field = "flex flex-col gap-2";
const label = "text-xs font-medium text-t3";

export function ScriptStudio() {
  const list = useShorts();
  const [shortId, setShortId] = useQueryState("short", parseAsString);
  const shorts = list.data?.data ?? [];
  const id = shortId ?? shorts.find((s) => s.stage === "Scripting")?.id ?? shorts[0]?.id;
  if (list.isError) return <ErrorState message={list.error.message} onRetry={() => list.refetch()} />;
  if (!id) return <Skeleton className="h-96" />;
  return <Studio key={id} id={id} shorts={shorts.map((s) => ({ id: s.id, title: s.title }))} onPick={(v) => void setShortId(v)} />;
}

function Studio({ id, shorts, onPick }: { id: string; shorts: { id: string; title: string }[]; onPick: (id: string) => void }) {
  const q = useShort(id);
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("Draft"));
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton className="h-96" />;
  return <Loaded key={q.data.id} short={q.data} shorts={shorts} onPick={onPick} tab={tab} setTab={(t) => void setTab(t)} />;
}

function Loaded({ short, shorts, onPick, tab, setTab }: { short: NonNullable<ReturnType<typeof useShort>["data"]>; shorts: { id: string; title: string }[]; onPick: (id: string) => void; tab: (typeof TABS)[number]; setTab: (t: (typeof TABS)[number]) => void }) {
  const router = useRouter();
  const createJob = useCreateJobSimple();
  const [beats, setBeats] = useState<ScriptBeat[]>(short.script);
  const [versions, setVersions] = useState<Version[]>([
    { v: 2, by: "Claude", w: "14:18", beats: short.script },
    { v: 1, by: "Claude", w: "13:40", beats: short.script.map((b) => ({ ...b })) },
  ]);
  const [comments, setComments] = useState<Comment[]>(
    short.id === "S-108"
      ? [{ a: "Dewi", on: "Beat 3", w: "13:52", t: "Can we say 28 °C and 82 °F? Half our TikTok viewers are in the US.", fix: [2, "Keep the warm side at 28 °C (82 °F) and check it with a probe thermometer, not the stick-on kind."] }]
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
  const [voicePlay, setVoicePlay] = useState(false);
  const [ask, setAsk] = useState("");
  const [cmText, setCmText] = useState("");

  const hooks = useMemo(
    () => [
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
  useEffect(() => {
    if (!voicePlay) return;
    const t = setTimeout(() => setVoicePlay(false), 5000);
    return () => clearTimeout(t);
  }, [voicePlay]);

  const edit = (i: number, text: string) => setBeats((b) => b.map((x, k) => (k === i ? { ...x, text } : x)));
  const runAsk = (text: string) => {
    if (!text.trim()) return;
    setBusy(true);
    if (text === "Shorter") setBeats((b) => b.map((x) => ({ ...x, text: x.text.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ") })));
    setAsk("");
    toast(`Asked ${model.split(" ")[0]}: ${text}`);
  };
  const send = () =>
    createJob.mutate(
      { type: "create_video", shortId: short.id },
      { onSuccess: (j) => { toast.success(`Job ${j.id} started.`); router.push(`/jobs/${j.id}`); }, onError: (e) => toast.error(e.message) },
    );
  const open = comments.filter((c) => !c.done);

  const tabs = (
    <Segmented
      label="Script tabs"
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
            <Select label="Short" value={short.id} onChange={onPick} className="max-w-64" options={shorts.map((s) => ({ value: s.id, label: `Short: ${s.title.slice(0, 22)}` }))} />
            <Button icon="refresh" onClick={() => runAsk("Regenerate")}>
              Regenerate
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)_320px]">
        <Card>
          <h2 className="text-[15px] font-bold">Brief</h2>
          <div className={field}>
            <label htmlFor="topic" className={label}>Topic</label>
            <div className="flex h-11 items-center gap-2.5 rounded-xl bg-s2 px-3.5">
              <Icon name="doc" size={16} className="text-t3" />
              <input id="topic" value={topic} onChange={(e) => setTopic(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
            </div>
          </div>
          <div className={field}>
            <label htmlFor="series" className={label}>Series</label>
            <Select id="series" variant="field" label="Series" value={series} onChange={setSeries} options={Object.keys(SERIES_COLOR)} />
          </div>
          <div className={field}>
            <span className={label}>Platforms</span>
            <div className="flex flex-wrap gap-1.5">
              {PLATFORMS.map((p) => {
                const on = platforms.includes(p);
                return (
                  <button key={p} aria-pressed={on} onClick={() => setPlatforms(on ? platforms.filter((x) => x !== p) : [...platforms, p])} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium", on ? "bg-blue/20 text-blue2" : "bg-s2 text-t2 hover:bg-s3")}>
                    <PlatformLogos platforms={[p]} size={14} />
                    {p}
                  </button>
                );
              })}
            </div>
          </div>
          <div className={field}>
            <span className={label}>Length</span>
            <Segmented label="Length" value={len} onChange={setLen} options={LENGTHS.map((l) => ({ value: l, label: l }))} />
          </div>
          <div className={field}>
            <label htmlFor="tone" className={label}>Tone</label>
            <Select id="tone" variant="field" label="Tone" value={tone} onChange={setTone} options={TONES} />
          </div>
          <div className={field}>
            <span className={label}>Model</span>
            {MODELS.map(([n, lg, d]) => (
              <button key={n} aria-pressed={model === n} onClick={() => setModel(n)} className={cn("flex items-center gap-3 rounded-xl p-3 text-left", model === n ? "bg-blue/15 ring-1 ring-blue" : "bg-s2 hover:bg-s3")}>
                <Logo name={lg} size={20} />
                <span className="flex flex-1 flex-col">
                  <b className="text-[13px]">{n}</b>
                  <span className="text-xs text-t3">{d}</span>
                </span>
                {model === n && <Icon name="check" size={16} className="text-blue2" />}
              </button>
            ))}
          </div>
          <div className={field}>
            <span className={label}>Sources</span>
            {sources.map(([lg, name], i) => (
              <div key={name} className="flex items-center gap-2.5 rounded-xl bg-s2 px-3 py-2">
                <Logo name={lg} size={16} />
                <span className="flex-1 truncate text-[13px]">{name}</span>
                <IconButton icon="close" label={`Remove ${name}`} tone="plain" small onClick={() => setSources(sources.filter((_, k) => k !== i))} />
              </div>
            ))}
            <button onClick={() => { setSources([...sources, ["GoogleDrive", `Source ${sources.length + 1}.pdf`]]); toast.success("Source added."); }} className="flex items-center gap-2 rounded-lg px-1 py-1.5 text-[13px] text-t2 hover:text-t1">
              <Icon name="plus" size={15} />
              Add source
            </button>
          </div>
        </Card>

        <Card>
          {tab === "Draft" && (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                {(["type", "list", "wand", "mic"] as IconName[]).map((ic) => (
                  <IconButton key={ic} icon={ic} label={`Tool ${ic}`} tone="plain" small onClick={() => toast(`${ic} tool is applied to the selected beat.`)} />
                ))}
                <span className="flex-1" />
                <Chip>{words} words</Chip>
                <Chip>0:{String(secs).padStart(2, "0")} read</Chip>
                <Chip color={C.green}>Brand voice 92%</Chip>
              </div>
              {busy && (
                <div className="flex items-center gap-3 rounded-xl bg-s2 p-3 text-[13px]">
                  <Icon name="wand" size={16} className="text-blue2" />
                  <span className="flex-1">Claude is writing…</span>
                  <div className="w-32"><ProgressBar value={0.6} height={4} /></div>
                </div>
              )}
              {beats.map((b, k) => (
                <div key={k} className="flex flex-col gap-2.5">
                  <div className={cn("flex flex-col gap-2 rounded-xl bg-s2 p-3.5", k === 0 && "ring-1 ring-blue/50")}>
                    <div className="flex items-center gap-2 text-xs text-t3">
                      <Chip color={b.kind === "Hook" ? C.blue : b.kind === "CTA" ? C.green : C.gray}>{b.kind}</Chip>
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
                        <Icon name="wand" size={16} className="text-blue2" />
                        <b className="flex-1">Hook options from Claude</b>
                        <span className="text-xs text-t3">Predicted 3s hold</span>
                      </div>
                      {hooks.map(([h, pct], i) => {
                        const on = b.text === h;
                        return (
                          <button key={i} onClick={() => edit(0, h)} className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-s3", on && "bg-s3")}>
                            <Icon name={on ? "check" : "plus"} size={15} />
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
                  <div key={i} className="flex flex-col gap-2 rounded-xl bg-s2 p-3.5">
                    <div className="flex items-center gap-2 text-[13px]">
                      <Avatar name={c.a} size={26} />
                      <b>{c.a}</b>
                      <span className="text-xs text-t3">on {c.on} · {c.w}</span>
                    </div>
                    <span className="text-[13px]">{c.t}</span>
                    <div className="flex gap-2">
                      {c.fix && (
                        <Button size="sm" variant="quiet" icon="check" onClick={() => { edit(c.fix![0], c.fix![1]); setComments(comments.map((x, k) => (k === i ? { ...x, done: true } : x))); toast.success("Suggestion applied."); }}>
                          Apply suggestion
                        </Button>
                      )}
                      <Button size="sm" variant="quiet" onClick={() => setComments(comments.map((x, k) => (k === i ? { ...x, done: true } : x)))}>
                        Resolve
                      </Button>
                    </div>
                  </div>
                );
              })}
              <form onSubmit={(e: FormEvent) => { e.preventDefault(); runAsk(ask); }} className="flex items-center gap-2.5 rounded-full bg-s2 py-1.5 pl-4 pr-1.5">
                <Icon name="wand" size={16} className="text-blue2" />
                <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Ask Claude to rewrite, shorten or translate a part" aria-label="Ask Claude" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
                <span className="hidden text-xs text-t3 sm:inline">{model}</span>
                <button aria-label="Send" className="grid size-9 place-items-center rounded-full bg-blue text-white hover:brightness-110">
                  <Icon name="send" size={16} />
                </button>
              </form>
              <div className="flex flex-wrap gap-1.5">
                {QUICK.map((t) => (
                  <Button key={t} size="sm" onClick={() => runAsk(t)}>
                    {t}
                  </Button>
                ))}
              </div>
            </>
          )}
          {tab === "Versions" && (
            <div className="flex flex-col gap-2.5">
              {versions.map((v, i) => (
                <div key={v.v} className="flex items-center gap-3 rounded-xl bg-s2 p-3">
                  <span className="grid size-[34px] place-items-center rounded-xl bg-s3 text-xs font-bold">v{v.v}</span>
                  <div className="flex flex-1 flex-col">
                    <b className="text-[13px]">Version {v.v}{i === 0 ? " · current" : ""}</b>
                    <span className="text-xs text-t3">{v.by} · {v.w}</span>
                  </div>
                  {i ? (
                    <Button size="sm" icon="undo" onClick={() => { setBeats(v.beats); setVersions([{ ...v, v: versions[0].v + 1, w: "now", by: "Arya" }, ...versions]); toast.success(`Restored v${v.v} as a new version.`); }}>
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
                <div key={i} className={cn("flex flex-col gap-1.5 rounded-xl bg-s2 p-3.5", c.done && "opacity-55")}>
                  <div className="flex items-center gap-2 text-[13px]">
                    <Avatar name={c.a} size={24} />
                    <b>{c.a}</b>
                    <span className="text-xs text-t3">on {c.on} · {c.w}</span>
                    <span className="flex-1" />
                    {c.done && <Chip color={C.green}>Resolved</Chip>}
                  </div>
                  <span className="text-[13px]">{c.t}</span>
                </div>
              ))}
              {comments.length === 0 && <span className="text-[13px] text-t3">No comments yet.</span>}
              <form
                onSubmit={(e: FormEvent) => { e.preventDefault(); if (!cmText.trim()) return; setComments([...comments, { a: "Arya", on: "Draft", w: "now", t: cmText.trim() }]); setCmText(""); }}
                className="flex items-center gap-2.5 rounded-full bg-s2 py-1.5 pl-4 pr-1.5"
              >
                <input value={cmText} onChange={(e) => setCmText(e.target.value)} placeholder="Add a comment for the team" aria-label="Comment" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
                <button aria-label="Send" className="grid size-9 place-items-center rounded-full bg-blue text-white hover:brightness-110">
                  <Icon name="send" size={16} />
                </button>
              </form>
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-[15px] font-bold">Shot plan</h2>
            <Chip color={C.blue}>14 shots</Chip>
          </div>
          <span className="text-[13px] text-t2">Claude turns each beat into shots. The 3D set is built in code when the job renders.</span>
          {SHOT_PLAN.map(([n, d, t]) => (
            <div key={n} className="flex items-center gap-3">
              <span className="h-[52px] w-10 shrink-0 overflow-hidden rounded-lg bg-s3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/media/frame${n % 10}.jpg`} alt="" className="size-full object-cover" />
              </span>
              <span className="flex flex-1 flex-col">
                <span className="text-xs text-t3">Shot {n} · {d}</span>
                <b className="text-[13px]">{t}</b>
              </span>
            </div>
          ))}
          <span className="text-xs text-t3">+ 8 more shots</span>
          <div className="flex flex-col gap-1 rounded-xl bg-s2 p-3">
            <div className="flex items-center gap-2 text-[13px]">
              <Logo name="ElevenLabs" size={18} />
              <b className="flex-1">Voice · Rina</b>
              <IconButton icon={voicePlay ? "pause" : "play"} label={voicePlay ? "Pause voice" : "Play voice"} tone="plain" small onClick={() => setVoicePlay((v) => !v)} />
            </div>
            <span className="text-xs text-t3">{voicePlay ? "Playing the script read aloud (simulated)…" : "Preview the script read aloud before rendering."}</span>
            {voicePlay && <ProgressBar value={0.4} height={3} />}
          </div>
          <Button variant="primary" icon="film" onClick={send} disabled={createJob.isPending}>
            Start video job
          </Button>
          <Button icon="copy" onClick={() => toast.success("Saved as a template.")}>
            Save as template
          </Button>
        </Card>
      </div>
    </>
  );
}
