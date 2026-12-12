"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useMemo, useState } from "react";
import { useInbox, useInboxState } from "@/lib/api/resources";
import { INBOX_TAGS, type InboxMessage, type InboxTag } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Avatar } from "@/components/avatar/avatar";
import { Chip } from "@/components/badge/chip";
import { PageHead } from "@/components/layout/page-head";
import { Skeleton } from "@/components/loading/skeleton";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { relative } from "@/lib/job-meta";
import { FILTERS, TAG_LABEL, TAG_TONE } from "@/modules/Inbox/utils/constant";
import { Thread } from "@/modules/Inbox/components/thread";
import { ChipButton } from "@/components/button/chip-button";
import { Segmented } from "@/components/tabs/segmented";

export function InboxView() {
  const q = useInbox();
  const [filter, setFilter] = useQueryState(
    "show",
    parseAsStringLiteral(FILTERS).withDefault("all"),
  );
  const [tag, setTag] = useState<InboxTag | null>(null);
  const [selectedId, setSelectedId] = useQueryState("m", parseAsString);
  const state = useInboxState();

  const all = q.data?.data ?? [];
  const items = useMemo(
    () =>
      all.filter(
        (m) =>
          (filter === "all" ? !m.done : filter === "unread" ? m.unread && !m.done : m.done) &&
          (!tag || m.tag === tag),
      ),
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
            onClick={() =>
              all.filter((m) => m.unread).forEach((m) => state.mutate({ id: m.id, unread: false }))
            }
          >
            Mark all read
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Filter inbox"
          value={filter}
          onChange={(f) => void setFilter(f)}
          options={FILTERS.map((f) => ({
            value: f,
            label: { all: "Open", unread: "Unread", done: "Done" }[f],
          }))}
        />
        <span className="flex-1" />
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filter label"
        >
          {INBOX_TAGS.map((t) => (
            <ChipButton
              key={t}
              size="sm"
              tone="solid"
              active={tag === t}
              onClick={() => setTag(tag === t ? null : t)}
            >
              {TAG_LABEL[t]}
            </ChipButton>
          ))}
        </div>
      </div>

      {q.isPending ? (
        <Skeleton className="h-96" />
      ) : q.isError ? (
        <ErrorState
          message={q.error.message}
          onRetry={() => q.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon="inbox"
          title="No messages here"
          hint="New messages from all accounts show up in this inbox."
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[380px_1fr]">
          <ul
            className="flex flex-col gap-1"
            aria-label="Message list"
          >
            {items.map((m) => (
              <li key={m.id}>
                <button
                  onClick={() => open(m)}
                  aria-current={selected?.id === m.id}
                  className={cn(
                    "flex w-full gap-3 rounded-2xl p-3 text-left transition",
                    selected?.id === m.id ? "bg-s2" : "hover:bg-s1",
                  )}
                >
                  <Avatar
                    name={m.username}
                    size={36}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-center gap-1.5">
                      <b className="truncate text-[13px]">{m.username}</b>
                      {m.unread && (
                        <i
                          className="size-2 rounded-full bg-blue"
                          aria-label="Unread"
                        />
                      )}
                      <span className="flex-1" />
                      <span className="text-xs text-t3">{relative(m.at)}</span>
                    </span>
                    <span className="line-clamp-2 text-[13px] text-t2">{m.text}</span>
                    <span className="flex items-center gap-1.5">
                      <PlatformLogos
                        platforms={[m.platform]}
                        size={12}
                      />
                      <Chip tone={TAG_TONE[m.tag]}>{TAG_LABEL[m.tag]}</Chip>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {selected && (
            <Thread
              key={selected.id}
              m={selected}
            />
          )}
        </div>
      )}
    </>
  );
}
