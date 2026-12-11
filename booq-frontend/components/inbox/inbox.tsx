"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useInbox, useInboxState, useReplyInbox } from "@/lib/api/resources";
import { INBOX_TAGS, type InboxMessage, type InboxTag } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Icon, PlatformLogos } from "@/components/ui/icon";
import { Avatar, Card, Chip, PageHead, Skeleton } from "@/components/ui/primitives";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { relative } from "@/components/jobs/job-meta";

const TAG_TONE: Record<InboxTag, "blue" | "violet" | "amber" | "green" | "red"> = {
  Question: "blue",
  Idea: "violet",
  "Brand deal": "amber",
  Praise: "green",
  "Needs a human": "red",
};
const TAG_LABEL: Record<InboxTag, string> = { Question: "Pertanyaan", Idea: "Ide", "Brand deal": "Kerja sama", Praise: "Pujian", "Needs a human": "Butuh manusia" };
const FILTERS = ["all", "unread", "done"] as const;

export function InboxView() {
  const q = useInbox();
  const [filter, setFilter] = useQueryState("show", parseAsStringLiteral(FILTERS).withDefault("all"));
  const [tag, setTag] = useState<InboxTag | null>(null);
  const [selectedId, setSelectedId] = useQueryState("m", parseAsString);
  const state = useInboxState();

  const all = q.data?.data ?? [];
  const items = useMemo(
    () => all.filter((m) => (filter === "all" ? !m.done : filter === "unread" ? m.unread && !m.done : m.done) && (!tag || m.tag === tag)),
    [all, filter, tag],
  );
  const selected = all.find((m) => m.id === selectedId) ?? items[0];
  const unread = all.filter((m) => m.unread && !m.done).length;

  const open = (m: InboxMessage) => {
    void setSelectedId(m.id);
    if (m.unread) state.mutate({ id: m.id, unread: false });
  };

  return (
    <>
      <PageHead
        title="Inbox"
        subtitle={`${unread} unread. The agent drafts replies, you decide.`}
        actions={
          <Button
            icon="check"
            disabled={!unread}
            onClick={() => all.filter((m) => m.unread).forEach((m) => state.mutate({ id: m.id, unread: false }))}
          >
            Mark all read
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Filter inbox" className="flex gap-1">
          {FILTERS.map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} onClick={() => void setFilter(f)} className={cn("h-9 rounded-full px-4 text-[13px] font-medium", filter === f ? "bg-s3" : "text-t2 hover:bg-s2")}>
              {{ all: "Open", unread: "Unread", done: "Done" }[f]}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter label">
          {INBOX_TAGS.map((t) => (
            <button key={t} aria-pressed={tag === t} onClick={() => setTag(tag === t ? null : t)} className={cn("rounded-full px-3 py-1 text-xs", tag === t ? "bg-blue text-white" : "bg-s2 text-t2 hover:bg-s3")}>
              {TAG_LABEL[t]}
            </button>
          ))}
        </div>
      </div>

      {q.isPending ? (
        <Skeleton className="h-96" />
      ) : q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon="inbox" title="No messages here" hint="New messages from all accounts show up in this inbox." />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[380px_1fr]">
          <ul className="flex flex-col gap-1" aria-label="Daftar pesan">
            {items.map((m) => (
              <li key={m.id}>
                <button onClick={() => open(m)} aria-current={selected?.id === m.id} className={cn("flex w-full gap-3 rounded-2xl p-3 text-left transition", selected?.id === m.id ? "bg-s2" : "hover:bg-s1")}>
                  <Avatar name={m.username} size={36} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-center gap-1.5">
                      <b className="truncate text-[13px]">{m.username}</b>
                      {m.unread && <i className="size-2 rounded-full bg-blue" aria-label="Unread" />}
                      <span className="flex-1" />
                      <span className="text-xs text-t3">{relative(m.at)}</span>
                    </span>
                    <span className="line-clamp-2 text-[13px] text-t2">{m.text}</span>
                    <span className="flex items-center gap-1.5">
                      <PlatformLogos platforms={[m.platform]} size={12} />
                      <Chip tone={TAG_TONE[m.tag]}>{TAG_LABEL[m.tag]}</Chip>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {selected && <Thread key={selected.id} m={selected} />}
        </div>
      )}
    </>
  );
}

function Thread({ m }: { m: InboxMessage }) {
  const reply = useReplyInbox();
  const state = useInboxState();
  const [text, setText] = useState(m.reply ?? m.suggestedReply);
  const send = () =>
    reply.mutate({ id: m.id, text }, { onSuccess: () => toast.success(`Balasan terkirim ke ${m.username} (simulasi).`), onError: (e) => toast.error(e.message) });

  return (
    <Card className="gap-4">
      <div className="flex items-center gap-3">
        <Avatar name={m.username} size={44} />
        <div className="flex flex-1 flex-col">
          <b>{m.username}</b>
          <span className="flex items-center gap-1.5 text-xs text-t3">
            <PlatformLogos platforms={[m.platform]} size={12} />
            {m.kind === "DM" ? "Pesan langsung" : `Komentar${m.onShort ? ` di ${m.onShort}` : ""}`} · {relative(m.at)}
          </span>
        </div>
        <Chip tone={TAG_TONE[m.tag]}>{TAG_LABEL[m.tag]}</Chip>
      </div>
      <p className="rounded-2xl bg-s2 p-4 text-sm leading-relaxed">{m.text}</p>
      {m.tag === "Needs a human" && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-red/15 p-3 text-[13px] text-red">
          <Icon name="warning" size={16} className="mt-0.5" />
          The agent flagged this message as needing your own answer. Write the reply yourself before sending.
        </div>
      )}
      {m.done && m.reply ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-t3">Balasan terkirim</span>
          <p className="rounded-2xl bg-blue/15 p-4 text-sm">{m.reply}</p>
          <div>
            <Button size="sm" variant="quiet" icon="undo" onClick={() => state.mutate({ id: m.id, done: false })}>
              Reopen
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 text-[13px] text-t2">
            <Icon name="wand" size={15} className="text-blue2" />
            Draft from Claude. Edit before sending.
          </div>
          <label htmlFor="reply" className="sr-only">
            Balasan
          </label>
          <textarea id="reply" rows={5} value={text} onChange={(e) => setText(e.target.value)} className="resize-none rounded-xl border border-transparent bg-s2 p-3.5 text-sm outline-none focus:border-blue2" />
          <div className="flex gap-2">
            <Button variant="primary" icon="send" onClick={send} disabled={reply.isPending || !text.trim()}>
              {reply.isPending ? "Sending..." : "Send reply"}
            </Button>
            <Button variant="quiet" onClick={() => setText(m.suggestedReply)} disabled={text === m.suggestedReply}>
              Kembalikan draf
            </Button>
            <span className="flex-1" />
            <Button variant="quiet" icon="check" onClick={() => state.mutate({ id: m.id, done: true })}>
              Done without replying
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
