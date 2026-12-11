"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAgent, useAgentMutations, useMe, useShorts } from "@/lib/api/hooks";
import type { AgentMessage } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { Button, IconButton } from "@/components/ui/button";
import { Icon, Logo, OutlineIcon, PlatformLogos } from "@/components/ui/icon";
import { Toggle } from "@/components/ui/overlay";
import { Avatar, Chip, Skeleton } from "@/components/ui/primitives";
import { ErrorState } from "@/components/ui/states";

const STARTERS = [
  ["Find ideas from comments", "Read this week's comments and suggest 5 shorts"],
  ["Plan next week", "Fill empty days on the calendar with shorts from Ideas"],
  ["Fix failed jobs", "Look at failed renders and retry the ones that can be fixed"],
  ["Reply to comments", "Draft replies for unread comments"],
] as const;

const MODES = ["Auto", "Plan first", "Ask before each step"] as const;
const MODELS = {
  Claude: ["Claude Opus", "Claude Sonnet", "Claude Haiku"],
  OpenAI: ["GPT-5", "GPT-5 mini", "GPT-4.1"],
  Gemini: ["Gemini 2.5 Pro", "Gemini 2.5 Flash"],
} as const;
type Provider = keyof typeof MODELS;
const PROVIDERS = Object.keys(MODELS) as Provider[];
const provOf = (m: string): Provider => PROVIDERS.find((p) => (MODELS[p] as readonly string[]).includes(m)) ?? "Claude";
const EFFORTS = ["Low", "Medium", "High"] as const;

const greet = () => {
  const h = new Date().getHours();
  return h < 11 ? "Good morning" : h < 15 ? "Good afternoon" : h < 22 ? "Good evening" : "Good night";
};

/** Infinity loop that runs while the agent thinks, and sits still once it is done. */
function Infinity({ moving }: { moving: boolean }) {
  const d = "M12 12C10.2 9.4 8.3 8 6 8a4 4 0 0 0 0 8c2.3 0 4.2-1.4 6-4s3.7-4 6-4a4 4 0 0 1 0 8c-2.3 0-4.2-1.4-6-4z";
  return (
    <span className="relative block size-5 shrink-0" aria-hidden>
      <svg viewBox="0 0 24 24" className="absolute inset-0 size-5 overflow-visible" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={d} pathLength={100} className="stroke-t2" opacity={moving ? 0.35 : 0.6} />
        {moving && <path d={d} pathLength={100} className="infm stroke-t1" />}
      </svg>
    </span>
  );
}

function Thinking({ t0 }: { t0: number }) {
  const [s, setS] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setS(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(i);
  }, [t0]);
  return (
    <div className="flex h-6 items-center gap-2 text-sm font-medium" role="status">
      <Infinity moving />
      <span className="thkt">Thinking</span>
      <span className="font-mono text-xs text-t3 tabular-nums">{s} s</span>
    </div>
  );
}

function AgentBubble({ m, onAdd }: { m: AgentMessage; onAdd: (i: number | "all") => void }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue/15 text-blue2">
        <Icon name="bot" size={18} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        {m.thoughtSec != null && (
          <div className="flex h-[22px] items-center gap-2 text-[13px] text-t3">
            <Infinity moving={false} />
            Thought for {m.thoughtSec}s
          </div>
        )}
        {m.tools.length > 0 && (
          <ul className="flex flex-col gap-1 text-[13px] text-t2">
            {m.tools.map((t, i) => (
              <li key={i} className="flex items-center gap-2">
                <Icon name="check" size={14} className="text-t3" />
                <span>{t.name}</span>
                <span className="text-t3">{t.detail}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{m.text}</p>
        {m.ideas.length > 0 && (
          <div className="flex flex-col gap-1 rounded-2xl bg-s1 p-3">
            <div className="mb-1 flex items-center gap-2">
              <Icon name="bulb" size={15} />
              <b className="flex-1 text-[13px]">{m.ideas.length} short ideas</b>
              {m.ideas.some((x) => !x.added) ? (
                <Button size="sm" icon="plus" onClick={() => onAdd("all")}>
                  Add all to Ideas
                </Button>
              ) : (
                <Chip tone="green">All added</Chip>
              )}
            </div>
            {m.ideas.map((x, i) => (
              <div key={i} className="flex items-center gap-2 py-1 text-[13px]">
                <Chip tone="blue">{x.series}</Chip>
                <span className="flex-1 truncate">{x.title}</span>
                {x.added ? (
                  <span className="flex items-center gap-1 text-xs text-t3">
                    <Icon name="check" size={13} />
                    Added
                  </span>
                ) : (
                  <Button size="sm" variant="quiet" icon="plus" onClick={() => onAdd(i)}>
                    Add
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
        {m.storyboards && m.storyboards.length > 0 && (
          <div className="flex flex-col gap-1 rounded-2xl bg-s1 p-3">
            <div className="mb-1 flex items-center gap-2">
              <Icon name="layers" size={15} />
              <b className="flex-1 text-[13px]">Storyboard · {m.storyboards.length} shorts</b>
              <span className="text-xs text-t3">{m.storyboards.reduce((n, b) => n + b.scenes, 0)} scenes</span>
            </div>
            {m.storyboards.map((b) => (
              <div key={b.title} className="flex items-center gap-2 py-1 text-[13px]">
                <span className="flex-1 truncate">{b.title}</span>
                <span className="text-xs text-t3">
                  {b.scenes} scenes · {b.seconds}s · 9:16
                </span>
              </div>
            ))}
          </div>
        )}
        {m.links.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {m.links.map((l) => (
              <Link key={l.href} href={l.href}>
                <Button size="sm" icon="arrowRight">
                  {l.label}
                </Button>
              </Link>
            ))}
          </div>
        )}
        <div className="-ml-1.5 flex gap-0.5">
          <IconButton
            icon="copy"
            label="Copy answer"
            tone="plain"
            small
            onClick={() => {
              void navigator.clipboard?.writeText(m.text);
              toast("Copied");
            }}
          />
        </div>
      </div>
    </div>
  );
}

function ModelPicker({ model, effort, onModel, onEffort }: { model: string; effort: string; onModel: (m: string) => void; onEffort: (e: string) => void }) {
  const [prov, setProv] = useState<Provider>(provOf(model));
  const [q, setQ] = useState("");
  const list = MODELS[prov].filter((m) => m.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Popover.Root onOpenChange={(o) => { if (o) { setProv(provOf(model)); setQ(""); } }}>
      <Popover.Trigger className="inline-flex h-[34px] max-w-[180px] items-center gap-1 rounded-[17px] pl-2.5 pr-2 text-[13px] text-t2 outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2 max-sm:max-w-[120px]" aria-label="Choose model">
        <span className="truncate">{model}</span>
        <Icon name="chevronDown" size={14} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" align="end" sideOffset={8} className="z-[170] flex min-h-[220px] w-[min(420px,calc(100vw-16px))] overflow-hidden rounded-2xl border border-s4 bg-s2 shadow-pop outline-none">
          <div className="flex flex-col gap-1.5 border-r border-s3 bg-s1 px-2 py-2.5" role="tablist" aria-label="Provider">
            {PROVIDERS.map((p) => (
              <button key={p} type="button" role="tab" aria-selected={p === prov} title={p} aria-label={p} onClick={() => setProv(p)} className={cn("grid size-[38px] place-items-center rounded-[11px] outline-none focus-visible:ring-2 focus-visible:ring-blue2", p === prov ? "bg-s3" : "opacity-55 hover:bg-s2 hover:opacity-90")}>
                <Logo name={p} size={20} />
              </button>
            ))}
          </div>
          <div className="min-w-0 flex-1 p-2">
            <div className="flex items-center gap-2 px-1.5 pb-2 pt-1 text-[13px]">
              <b>Models</b>
              <span className="flex-1" />
              <label className="inline-flex items-center gap-1.5 text-xs text-t3">
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Quick search" aria-label="Search models" className="w-[92px] bg-transparent text-right text-xs text-t1 outline-none placeholder:text-t3" />
                <Icon name="search" size={14} />
              </label>
            </div>
            <div role="radiogroup" aria-label="Model" className="flex flex-col gap-0.5">
              {list.map((m) => {
                const on = m === model;
                return (
                  <div key={m} className={cn("relative flex h-[42px] items-center gap-2.5 rounded-[11px] px-2.5 text-[13px] hover:bg-s3", on && "bg-s3")}>
                    <Popover.Close asChild>
                      <button type="button" role="radio" aria-checked={on} onClick={() => onModel(m)} className="flex h-full min-w-0 flex-1 items-center gap-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-blue2">
                        <Logo name={prov} size={18} />
                        <span className="flex-1 truncate">{m}</span>
                        <span className={cn("size-4 shrink-0 rounded-full border-[1.5px]", on ? "border-t1 bg-[radial-gradient(var(--t1)_0_3.5px,transparent_4px)]" : "border-s4")} />
                      </button>
                    </Popover.Close>
                    {on && (
                      <button type="button" onClick={() => onEffort(EFFORTS[(EFFORTS.indexOf(effort as (typeof EFFORTS)[number]) + 1) % EFFORTS.length])} aria-label={`Effort: ${effort}. Click to change`} className="absolute right-9 inline-flex h-6 items-center gap-0.5 rounded-xl bg-s4 pl-2.5 pr-1.5 text-xs text-t2 outline-none hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2">
                        {effort}
                        <Icon name="chevronRight" size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
              {list.length === 0 && <span className="px-2.5 py-4 text-[13px] text-t3">No model matches.</span>}
            </div>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Side() {
  const q = useAgent();
  const { decide } = useAgentMutations();
  const [perm, setPerm] = useState({ post: true, spend: true, read: true, reply: false });
  const pending = (q.data?.tasks ?? []).filter((t) => !t.done);
  return (
    <aside className="flex w-full shrink-0 flex-col gap-3 overflow-y-auto border-line p-4 max-lg:max-h-[45vh] max-lg:border-t lg:w-[330px] lg:border-l" aria-label="Agent panel">
      <section className="flex flex-col gap-2.5 rounded-card bg-s1 p-4">
        <div className="flex items-center gap-2">
          <b className="flex-1 text-sm">Needs your approval</b>
          <Chip tone={pending.length ? "amber" : "gray"}>{pending.length}</Chip>
        </div>
        {pending.length === 0 ? (
          <span className="text-[13px] text-t3">Nothing waiting. The agent asks here before it acts.</span>
        ) : (
          pending.map((t) => (
            <div key={t.id} className="flex flex-col gap-2 rounded-xl bg-s2 p-3">
              <div className="flex items-start gap-2">
                <PlatformLogos platforms={[t.platform]} size={16} />
                <b className="flex-1 text-[13px]">{t.title}</b>
              </div>
              <span className="text-xs text-t3">{t.detail}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="primary" icon="check" onClick={() => decide.mutate({ id: t.id, decision: "approve" }, { onSuccess: () => toast.success("Approved. The agent did it."), onError: (e) => toast.error(e.message) })}>
                  Approve
                </Button>
                <Button size="sm" variant="quiet" onClick={() => decide.mutate({ id: t.id, decision: "dismiss" }, { onSuccess: () => toast("Declined") })}>
                  Decline
                </Button>
              </div>
            </div>
          ))
        )}
      </section>
      <section className="flex flex-col gap-2.5 rounded-card bg-s1 p-4">
        <div className="flex flex-col">
          <b className="text-sm">Tools it can use</b>
          <span className="text-xs text-t3">MCP tools from your connectors</span>
        </div>
        {[
          ["Pipeline", "Read and add shorts", "kanban", true],
          ["Calendar", "Read and schedule posts", "calendar", true],
          ["Inbox", "Read comments, draft replies", "inbox", true],
          ["Analytics", "Read numbers", "chart", true],
          ["Publish", "Post to accounts", "send", false],
        ].map(([n, d, ic, on]) => (
          <div key={n as string} className="flex items-center gap-2.5">
            <span className="grid size-[30px] place-items-center rounded-lg bg-s2">
              <Icon name={ic as "kanban"} size={16} />
            </span>
            <div className="flex flex-1 flex-col">
              <b className="text-[13px]">{n as string}</b>
              <span className="text-xs text-t3">{d as string}</span>
            </div>
            {on ? <Chip tone="green">On</Chip> : <Chip tone="amber">Asks first</Chip>}
          </div>
        ))}
      </section>
      <section className="flex flex-col gap-2.5 rounded-card bg-s1 p-4">
        <b className="text-sm">Permissions</b>
        {([["post", "Ask before posting"], ["spend", "Ask before spending over 100 credits"], ["read", "Read comments and DMs"], ["reply", "Send replies without asking"]] as const).map(([k, t]) => (
          <div key={k} className="flex items-center gap-2 text-[13px]">
            <span className="flex-1 text-t2">{t}</span>
            <Toggle label={t} checked={perm[k]} onChange={(v) => setPerm((p) => ({ ...p, [k]: v }))} />
          </div>
        ))}
      </section>
    </aside>
  );
}

export function AgentView() {
  const q = useAgent();
  const me = useMe();
  const shorts = useShorts();
  const { send, addIdeas, clear } = useAgentMutations();
  const { workspace, setMobileNav, openModal } = useUi();
  const [text, setText] = useState("");
  const [panel, setPanel] = useState(false);
  const [mode, setMode] = useState<(typeof MODES)[number]>("Auto");
  const [model, setModel] = useState<string>("Claude Opus");
  const [effort, setEffort] = useState("Medium");
  const [thinking, setThinking] = useState<{ text: string; t0: number } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  const count = q.data?.messages.length ?? 0;
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [count, thinking]);
  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  if (q.isPending) return <Skeleton className="m-6 h-[70vh]" />;
  if (q.isError) return <div className="p-6"><ErrorState message={q.error.message} onRetry={() => q.refetch()} /></div>;

  const { messages, tasks } = q.data;
  const pending = tasks.filter((t) => !t.done);
  const first = messages.find((m) => m.role === "user")?.text;
  const title = first ? (first.length > 42 ? `${first.slice(0, 40).trim()}…` : first) : "New chat";
  const name = me.data?.name.split(" ")[0] ?? "";

  const ask = (t: string) => {
    const v = t.trim();
    if (!v || thinking) return;
    setText("");
    const t0 = Date.now();
    setThinking({ text: v, t0 });
    // Mock replies are instant, so hold them briefly to show the thinking row.
    setTimeout(() => {
      send.mutate(v, { onError: (e) => toast.error(e.message), onSettled: () => setThinking(null) });
    }, 900);
  };
  const newChat = () => {
    if (messages.length === 0) return toast("You are already in a new chat");
    clear.mutate(undefined, { onSuccess: () => toast("New chat started") });
  };

  return (
    <div className="flex h-screen min-h-0 flex-col lg:flex-row">
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex min-h-14 items-center gap-1 px-4 pb-2.5 pt-3.5 sm:px-6">
          <IconButton icon="sidebar" label="Open menu" tone="plain" small className="pointer-events-auto lg:hidden" onClick={() => setMobileNav(true)} />
          <Dropdown.Root>
            <Dropdown.Trigger className="pointer-events-auto inline-flex h-8 min-w-0 max-w-[min(420px,60vw)] items-center gap-1.5 rounded-[10px] pl-2.5 pr-2 text-sm font-semibold outline-none hover:bg-s1 focus-visible:ring-2 focus-visible:ring-blue2" aria-label="Chat sessions">
              <span className="truncate">{title}</span>
              <Icon name="chevronDown" size={14} className="text-t2" />
            </Dropdown.Trigger>
            <Dropdown.Portal>
              <Dropdown.Content align="start" sideOffset={6} className="z-[170] w-[min(340px,calc(100vw-16px))] dd">
                <div className="px-2.5 pb-1 pt-2 text-xs text-t3">This workspace</div>
                <Dropdown.Item className="flex items-center gap-2 rounded-[10px] bg-s2 px-2.5 py-2 text-[13px] outline-none">
                  <span className="flex-1 truncate">{title}</span>
                  <Icon name="check" size={14} />
                </Dropdown.Item>
                <Dropdown.Item onSelect={newChat} className="mi">
                  <Icon name="plus" size={15} /> New chat
                </Dropdown.Item>
              </Dropdown.Content>
            </Dropdown.Portal>
          </Dropdown.Root>
          <span className="flex-1" />
          <button type="button" aria-pressed={panel} onClick={() => setPanel((p) => !p)} className="pointer-events-auto inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[13px] text-t2 outline-none hover:bg-s1 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2">
            <Icon name="check" size={15} />
            {pending.length ? `${pending.length} to approve` : "Approvals"}
          </button>
          <IconButton icon="plus" label="New chat" tone="plain" small className="pointer-events-auto" onClick={newChat} />
        </div>

        <div className="agmask flex min-h-0 flex-1 flex-col overflow-y-auto pt-[72px]" aria-live="polite">
          <div className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-6 px-4 pb-6 sm:px-6">
            {messages.length === 0 && !thinking ? (
              <div className="flex flex-col items-center gap-3.5 px-2 py-6 text-center">
                <Avatar name="Agent" size={48} />
                <h1 className="text-xl font-bold">
                  {greet()}, {name}. What should we work on?
                </h1>
                <span className="text-[13px] text-t2">I can read your pipeline, calendar, comments and analytics in {workspace}.</span>
                <div className="grid w-full gap-2 sm:grid-cols-2">
                  {STARTERS.map(([t, d]) => (
                    <button key={t} onClick={() => ask(d)} className="flex flex-col gap-0.5 rounded-xl bg-s1 p-3 text-left outline-none transition hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2">
                      <b className="text-[13px]">{t}</b>
                      <span className="text-xs text-t3">{d}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <AnimatePresence initial={false}>
                  {messages.map((m) => (
                    <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={m.role === "user" ? "flex justify-end" : undefined}>
                      {m.role === "user" ? (
                        <p className="max-w-[80%] rounded-[18px] bg-s2 px-4 py-2.5 text-[15px]">{m.text}</p>
                      ) : (
                        <AgentBubble m={m} onAdd={(i) => addIdeas.mutate({ messageId: m.id, index: i }, { onSuccess: () => toast.success("Added to Ideas in the pipeline."), onError: (e) => toast.error(e.message) })} />
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
                {thinking && (
                  <>
                    <div className="flex justify-end">
                      <p className="max-w-[80%] rounded-[18px] bg-s2 px-4 py-2.5 text-[15px]">{thinking.text}</p>
                    </div>
                    <div className="flex gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue/15 text-blue2">
                        <Icon name="bot" size={18} />
                      </span>
                      <Thinking t0={thinking.t0} />
                    </div>
                  </>
                )}
              </>
            )}
            <div ref={endRef} />
          </div>
        </div>

        <div className="px-3 pb-4 sm:px-6">
          <div className="mx-auto w-full max-w-[760px]">
            <div className="mx-3.5 flex h-[34px] items-center gap-1 rounded-t-[14px] border border-b-0 border-s3 bg-s1 px-1.5 text-xs text-t2">
              <span className="inline-flex h-[26px] min-w-0 items-center gap-1.5 truncate rounded-lg px-2">
                <Icon name="building" size={14} className="text-t3" />
                {workspace}
              </span>
              <span className="inline-flex h-[26px] min-w-0 items-center gap-1.5 truncate rounded-lg px-2 max-sm:hidden">
                <Icon name="kanban" size={14} className="text-t3" />
                Pipeline · {shorts.data?.data.length ?? 0} shorts
              </span>
            </div>
            <form
              className="rounded-[22px] border border-s3 bg-s2 focus-within:border-s4"
              onSubmit={(e) => {
                e.preventDefault();
                ask(text);
              }}
            >
              <label htmlFor="agent-input" className="sr-only">
                Message the agent
              </label>
              <textarea
                id="agent-input"
                ref={taRef}
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    ask(text);
                  }
                }}
                placeholder="Hi, what do you need today?"
                className="block max-h-[200px] min-h-[52px] w-full resize-none bg-transparent px-[18px] pb-1.5 pt-4 text-[15px] outline-none placeholder:text-t3"
              />
              <div className="flex items-center gap-2 px-2.5 pb-2.5 pt-1.5">
                <button type="button" aria-label="Connectors" title="Connectors" onClick={() => openModal("connectors")} className="grid size-[34px] shrink-0 place-items-center rounded-full bg-s3 outline-none hover:bg-s4 focus-visible:ring-2 focus-visible:ring-blue2">
                  <Icon name="plus" size={18} />
                </button>
                <Dropdown.Root>
                  <Dropdown.Trigger className="inline-flex h-[34px] items-center gap-1.5 rounded-[17px] px-2.5 text-[13px] outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2" aria-label="Agent mode">
                    <OutlineIcon name="gauge" size={16} className="text-t2" />
                    <span className="max-sm:hidden">{mode}</span>
                  </Dropdown.Trigger>
                  <Dropdown.Portal>
                    <Dropdown.Content side="top" align="start" sideOffset={8} className="z-[170] dd">
                      {MODES.map((m) => (
                        <Dropdown.Item key={m} onSelect={() => setMode(m)} className="mi">
                          <span className="flex-1">{m}</span>
                          {mode === m && <Icon name="check" size={14} />}
                        </Dropdown.Item>
                      ))}
                    </Dropdown.Content>
                  </Dropdown.Portal>
                </Dropdown.Root>
                <span className="flex-1" />
                <ModelPicker model={model} effort={effort} onModel={setModel} onEffort={setEffort} />
                <button type="button" aria-label="Voice input" onClick={() => toast("Voice input is not available in this demo")} className="grid size-[34px] shrink-0 place-items-center rounded-full border border-s4 text-t2 outline-none hover:bg-s3 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2">
                  <OutlineIcon name="mic" size={18} />
                </button>
                <button type="submit" aria-label="Send" disabled={!text.trim() || !!thinking} className="grid size-[34px] shrink-0 place-items-center rounded-full bg-green text-[#0b0b0b] outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-blue2 disabled:opacity-45">
                  <Icon name="arrowUp" size={18} />
                </button>
              </div>
            </form>
            <p className="mt-1.5 text-center text-xs text-t3">Replies in mock mode come from sample data, not from Claude yet.</p>
          </div>
        </div>
      </div>
      {panel && <Side />}
    </div>
  );
}
