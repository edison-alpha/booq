"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAgent, useAgentModels, useAgentMutations, useMe, useShorts } from "@/lib/api/hooks";
import { useUi } from "@/lib/stores/ui-store";
import { IconButton } from "@/components/button/button";
import { Icon, OutlineIcon } from "@/components/icon/icon";
import { Avatar } from "@/components/avatar/avatar";
import { Skeleton } from "@/components/loading/skeleton";
import { ErrorState } from "@/components/empty/error-state";
import { MODES, STARTERS } from "@/modules/Agent/utils/constant";
import { greet } from "@/modules/Agent/utils/helpers";
import { AgentBubble } from "@/modules/Agent/components/agent-bubble";
import { Thinking } from "@/modules/Agent/components/thinking";
import { ModelPicker, modelKey } from "@/modules/Agent/components/model-picker";
import { Side } from "@/modules/Agent/components/side";
import { MAX_IMAGES, toAttachment, type Attachment } from "@/modules/Agent/utils/image";

export function AgentView() {
  const q = useAgent();
  const me = useMe();
  const shorts = useShorts();
  const { send, addIdeas, clear } = useAgentMutations();
  const { workspace, setMobileNav } = useUi();
  const router = useRouter();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  const [panel, setPanel] = useState(false);
  const [mode, setMode] = useState<(typeof MODES)[number]>("Auto");
  const models = useAgentModels();
  const [modelKeySel, setModelKeySel] = useState<string | null>(null);
  const chosen =
    models.data?.models.find((m) => modelKey(m) === modelKeySel) ?? models.data?.models[0];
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
  if (q.isError)
    return (
      <div className="p-6">
        <ErrorState
          message={q.error.message}
          onRetry={() => q.refetch()}
        />
      </div>
    );

  const { messages, tasks } = q.data;
  const pending = tasks.filter((t) => !t.done);
  const first = messages.find((m) => m.role === "user")?.text;
  const title = first ? (first.length > 42 ? `${first.slice(0, 40).trim()}…` : first) : "New chat";
  const name = me.data?.name.split(" ")[0] ?? "";

  const addFiles = async (list: FileList | null) => {
    const picked = Array.from(list ?? []).slice(0, MAX_IMAGES - files.length);
    if ((list?.length ?? 0) > picked.length) toast(`You can attach up to ${MAX_IMAGES} images.`);
    for (const f of picked) {
      try {
        const a = await toAttachment(f);
        setFiles((cur) => (cur.length < MAX_IMAGES ? [...cur, a] : cur));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "That image could not be added.");
      }
    }
    if (picker.current) picker.current.value = "";
  };
  const ask = (t: string) => {
    const v = t.trim();
    if (!v || thinking) return;
    const images = files.map((f) => ({ mime: f.mime, data: f.data }));
    setFiles([]);
    setText("");
    const t0 = Date.now();
    setThinking({ text: v, t0 });
    send.mutate(
      {
        text: v,
        provider: chosen?.provider,
        model:
          chosen?.provider === "claude" || chosen?.id.startsWith("cli:") ? chosen.id : undefined,
        images: images.length ? images : undefined,
      },
      {
        onError: (e) => toast.error(e.message),
        onSettled: () => setThinking(null),
      },
    );
  };
  const newChat = () => {
    if (messages.length === 0) return toast("You are already in a new chat");
    clear.mutate(undefined, { onSuccess: () => toast("New chat started") });
  };

  return (
    <div className="flex h-screen min-h-0 flex-col lg:flex-row">
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex min-h-14 items-center gap-1 px-4 pb-2.5 pt-3.5 sm:px-6">
          <IconButton
            icon="sidebar"
            label="Open menu"
            tone="plain"
            small
            className="pointer-events-auto lg:hidden"
            onClick={() => setMobileNav(true)}
          />
          <Dropdown.Root>
            <Dropdown.Trigger
              className="pointer-events-auto inline-flex h-8 min-w-0 max-w-[min(420px,60vw)] items-center gap-1.5 rounded-[10px] pl-2.5 pr-2 text-sm font-semibold outline-none hover:bg-s1 focus-visible:ring-2 focus-visible:ring-blue2"
              aria-label="Chat sessions"
            >
              <span className="truncate">{title}</span>
              <Icon
                name="chevronDown"
                size={14}
                className="text-t2"
              />
            </Dropdown.Trigger>
            <Dropdown.Portal>
              <Dropdown.Content
                align="start"
                sideOffset={6}
                className="z-[170] w-[min(340px,calc(100vw-16px))] dd"
              >
                <div className="px-2.5 pb-1 pt-2 text-xs text-t3">This workspace</div>
                <Dropdown.Item className="flex items-center gap-2 rounded-[10px] bg-s2 px-2.5 py-2 text-[13px] outline-none">
                  <span className="flex-1 truncate">{title}</span>
                  <Icon
                    name="check"
                    size={14}
                  />
                </Dropdown.Item>
                <Dropdown.Item
                  onSelect={newChat}
                  className="mi"
                >
                  <Icon
                    name="plus"
                    size={15}
                  />{" "}
                  New chat
                </Dropdown.Item>
              </Dropdown.Content>
            </Dropdown.Portal>
          </Dropdown.Root>
          <span className="flex-1" />
          <button
            type="button"
            aria-pressed={panel}
            onClick={() => setPanel((p) => !p)}
            className="pointer-events-auto inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[13px] text-t2 outline-none hover:bg-s1 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2"
          >
            <Icon
              name="check"
              size={15}
            />
            {pending.length ? `${pending.length} to approve` : "Approvals"}
          </button>
          <IconButton
            icon="plus"
            label="New chat"
            tone="plain"
            small
            className="pointer-events-auto"
            onClick={newChat}
          />
        </div>

        <div
          className="agmask flex min-h-0 flex-1 flex-col overflow-y-auto pt-[72px]"
          aria-live="polite"
        >
          <div className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-6 px-4 pb-6 sm:px-6">
            {messages.length === 0 && !thinking ? (
              <div className="flex flex-col items-center gap-3.5 px-2 py-6 text-center">
                <Avatar
                  name="Agent"
                  size={48}
                />
                <h1 className="text-xl font-bold">
                  {greet()}, {name}. What should we work on?
                </h1>
                <span className="text-[13px] text-t2">
                  I can read your pipeline, calendar, comments and analytics in {workspace}.
                </span>
                <div className="grid w-full gap-2 sm:grid-cols-2">
                  {STARTERS.map(([t, d]) => (
                    <button
                      key={t}
                      onClick={() => ask(d)}
                      className="flex flex-col gap-0.5 rounded-xl bg-s1 p-3 text-left outline-none transition hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2"
                    >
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
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={m.role === "user" ? "flex justify-end" : undefined}
                    >
                      {m.role === "user" ? (
                        <p className="max-w-[80%] rounded-[18px] bg-s2 px-4 py-2.5 text-[15px]">
                          {m.text}
                          {m.attachments && m.attachments.length > 0 && (
                            <span className="mt-1 block text-xs text-t3">
                              {m.attachments.length} {m.attachments.length > 1 ? "images" : "image"}{" "}
                              attached
                            </span>
                          )}
                        </p>
                      ) : (
                        <AgentBubble
                          m={m}
                          onAdd={(i) =>
                            addIdeas.mutate(
                              { messageId: m.id, index: i },
                              {
                                onSuccess: () => toast.success("Added to Ideas in the pipeline."),
                                onError: (e) => toast.error(e.message),
                              },
                            )
                          }
                        />
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
                {thinking && (
                  <>
                    <div className="flex justify-end">
                      <p className="max-w-[80%] rounded-[18px] bg-s2 px-4 py-2.5 text-[15px]">
                        {thinking.text}
                      </p>
                    </div>
                    <div className="flex gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue/15 text-blue2">
                        <Icon
                          name="bot"
                          size={18}
                        />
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
                <Icon
                  name="building"
                  size={14}
                  className="text-t3"
                />
                {workspace}
              </span>
              <span className="inline-flex h-[26px] min-w-0 items-center gap-1.5 truncate rounded-lg px-2 max-sm:hidden">
                <Icon
                  name="kanban"
                  size={14}
                  className="text-t3"
                />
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
              {files.length > 0 && (
                <ul className="flex flex-wrap gap-2 px-3.5 pt-3">
                  {files.map((f) => (
                    <li
                      key={f.id}
                      className="relative"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={f.preview}
                        alt={f.name}
                        className="size-14 rounded-lg object-cover"
                      />
                      <button
                        type="button"
                        aria-label={`Remove ${f.name}`}
                        onClick={() => setFiles((cur) => cur.filter((x) => x.id !== f.id))}
                        className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-s4 outline-none hover:bg-red focus-visible:ring-2 focus-visible:ring-blue2"
                      >
                        <Icon
                          name="close"
                          size={11}
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <label
                htmlFor="agent-input"
                className="sr-only"
              >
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
                <input
                  ref={picker}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  hidden
                  tabIndex={-1}
                  onChange={(e) => void addFiles(e.target.files)}
                />
                <Dropdown.Root>
                  <Dropdown.Trigger
                    aria-label="Add to message"
                    title="Add to message"
                    className="grid size-[34px] shrink-0 place-items-center rounded-full bg-s3 outline-none hover:bg-s4 focus-visible:ring-2 focus-visible:ring-blue2"
                  >
                    <Icon
                      name="plus"
                      size={18}
                    />
                  </Dropdown.Trigger>
                  <Dropdown.Portal>
                    <Dropdown.Content
                      side="top"
                      align="start"
                      sideOffset={8}
                      className="z-[170] dd"
                    >
                      <Dropdown.Item
                        onSelect={() => picker.current?.click()}
                        disabled={files.length >= MAX_IMAGES}
                        className="mi"
                      >
                        <Icon
                          name="image"
                          size={15}
                        />
                        <span className="flex-1">Attach images</span>
                      </Dropdown.Item>
                      <Dropdown.Item
                        onSelect={() => router.push("/integrations")}
                        className="mi"
                      >
                        <Icon
                          name="plug"
                          size={15}
                        />
                        <span className="flex-1">Connectors</span>
                      </Dropdown.Item>
                    </Dropdown.Content>
                  </Dropdown.Portal>
                </Dropdown.Root>
                <Dropdown.Root>
                  <Dropdown.Trigger
                    className="inline-flex h-[34px] items-center gap-1.5 rounded-[17px] px-2.5 text-[13px] outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2"
                    aria-label="Agent mode"
                  >
                    <OutlineIcon
                      name="gauge"
                      size={16}
                      className="text-t2"
                    />
                    <span className="max-sm:hidden">{mode}</span>
                  </Dropdown.Trigger>
                  <Dropdown.Portal>
                    <Dropdown.Content
                      side="top"
                      align="start"
                      sideOffset={8}
                      className="z-[170] dd"
                    >
                      {MODES.map((m) => (
                        <Dropdown.Item
                          key={m}
                          onSelect={() => setMode(m)}
                          className="mi"
                        >
                          <span className="flex-1">{m}</span>
                          {mode === m && (
                            <Icon
                              name="check"
                              size={14}
                            />
                          )}
                        </Dropdown.Item>
                      ))}
                    </Dropdown.Content>
                  </Dropdown.Portal>
                </Dropdown.Root>
                <span className="flex-1" />
                <ModelPicker
                  models={models.data?.models ?? []}
                  note={models.data?.note ?? models.error?.message ?? null}
                  value={modelKeySel}
                  loading={models.isPending}
                  onChange={setModelKeySel}
                />
                <button
                  type="submit"
                  aria-label="Send"
                  disabled={!text.trim() || !!thinking}
                  className="grid size-[34px] shrink-0 place-items-center rounded-full bg-green text-[#0b0b0b] outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-blue2 disabled:opacity-45"
                >
                  <Icon
                    name="arrowUp"
                    size={18}
                  />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      {panel && <Side />}
    </div>
  );
}
