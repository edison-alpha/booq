"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAgent, useAgentMutations } from "@/lib/api/hooks";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { IconButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { PAGE_NAMES } from "@/modules/Shell/utils/constant";

/** Floating "Ask agent" bar. It stays out of the way on the Agent page, which has its own composer. */
export function AskBar() {
  const { modal, closeModal, collapsed } = useUi();
  const path = usePathname();
  const open = modal === "ask" && path !== "/";
  const [text, setText] = useState("");
  const agent = useAgent();
  const { send } = useAgentMutations();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const msgs = (agent.data?.messages ?? []).slice(-6);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (open) input.current?.focus();
    else setSent(false);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeModal();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeModal]);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [msgs.length, open]);

  const submit = () => {
    const t = text.trim();
    if (!t || send.isPending) return;
    setText("");
    setSent(true);
    send.mutate({ text: t }, { onError: (e) => toast.error(e.message) });
  };
  const seg = path.split("/")[1] ?? "";

  return (
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            "pointer-events-none fixed bottom-3 right-0 z-[150] flex justify-center px-2.5 lg:bottom-5 lg:px-4",
            collapsed ? "lg:left-[68px]" : "lg:left-[264px]",
            "left-0",
          )}
        >
          <motion.div
            role="dialog"
            aria-label="Ask agent"
            className="pointer-events-auto flex w-[min(700px,100%)] flex-col gap-2"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {sent && msgs.length > 0 && (
              <div className="flex max-h-[min(46vh,420px)] flex-col overflow-hidden rounded-[14px] border border-s3 bg-s1 shadow-pop">
                <div className="flex items-center gap-2 border-b border-s3 px-3.5 py-2.5">
                  <span className="flex-1 truncate text-xs text-t3">Agent chat</span>
                  <Link
                    href="/"
                    onClick={closeModal}
                    className="text-xs font-medium text-blue2 hover:underline"
                  >
                    Open in Agent
                  </Link>
                </div>
                <div
                  ref={list}
                  className="flex flex-col gap-3 overflow-y-auto px-3.5 py-3"
                  aria-live="polite"
                >
                  {msgs.map((m) =>
                    m.role === "user" ? (
                      <div
                        key={m.id}
                        className="max-w-[80%] self-end rounded-[14px] bg-s3 px-3 py-2 text-sm"
                      >
                        {m.text}
                      </div>
                    ) : (
                      <div
                        key={m.id}
                        className="flex flex-col items-start gap-1.5 text-sm leading-normal"
                      >
                        <span className="whitespace-pre-wrap">{m.text}</span>
                        {m.ideas.length > 0 && (
                          <Link
                            href="/"
                            onClick={closeModal}
                            className="text-xs font-medium text-blue2 hover:underline"
                          >
                            See {m.ideas.length} ideas in Agent
                          </Link>
                        )}
                        {m.links.map((l) => (
                          <Link
                            key={l.href}
                            href={l.href}
                            onClick={closeModal}
                            className="text-xs font-medium text-blue2 hover:underline"
                          >
                            {l.label}
                          </Link>
                        ))}
                      </div>
                    ),
                  )}
                  {send.isPending && <span className="text-[13px] text-t3">Thinking…</span>}
                </div>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
              className="overflow-hidden rounded-[14px] border border-s4 bg-s2 shadow-pop"
            >
              <div className="flex items-center gap-2 border-b border-s3 py-1.5 pl-4 pr-2 text-[13px] text-t2">
                <span className="flex-1 truncate">
                  Ask the agent about {PAGE_NAMES[seg] ?? "this page"}.
                </span>
                <IconButton
                  icon="close"
                  label="Close (Esc)"
                  tone="plain"
                  small
                  type="button"
                  onClick={closeModal}
                />
              </div>
              <div className="flex items-center gap-2 py-2 pl-2.5 pr-2">
                <span className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] bg-blue2/15 px-2.5 text-sm text-blue2 max-lg:hidden">
                  <Icon
                    name="bot"
                    size={16}
                  />
                  Ask agent
                </span>
                <input
                  ref={input}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Describe what you need"
                  aria-label="Ask the agent"
                  autoComplete="off"
                  className="h-8 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-t3"
                />
                <IconButton
                  icon="enter"
                  label="Send"
                  tone="plain"
                  type="submit"
                  disabled={!text.trim() || send.isPending}
                />
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
