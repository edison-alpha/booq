"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useInboxState, useReplyInbox } from "@/lib/api/resources";
import { type InboxMessage } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Avatar } from "@/components/avatar/avatar";
import { Card } from "@/components/card/card";
import { Chip } from "@/components/badge/chip";
import { relative } from "@/lib/job-meta";
import { TAG_LABEL, TAG_TONE } from "@/modules/Inbox/utils/constant";

export function Thread({ m }: { m: InboxMessage }) {
  const reply = useReplyInbox();
  const state = useInboxState();
  const [text, setText] = useState(m.reply ?? m.suggestedReply);
  const send = () =>
    reply.mutate(
      { id: m.id, text },
      {
        onSuccess: () => toast.success(`Balasan terkirim ke ${m.username} (simulasi).`),
        onError: (e) => toast.error(e.message),
      },
    );

  return (
    <Card className="gap-4">
      <div className="flex items-center gap-3">
        <Avatar
          name={m.username}
          size={44}
        />
        <div className="flex flex-1 flex-col">
          <b>{m.username}</b>
          <span className="flex items-center gap-1.5 text-xs text-t3">
            <PlatformLogos
              platforms={[m.platform]}
              size={12}
            />
            {m.kind === "DM" ? "Direct message" : `Comment${m.onShort ? ` on ${m.onShort}` : ""}`}{" "}
            · {relative(m.at)}
          </span>
        </div>
        <Chip tone={TAG_TONE[m.tag]}>{TAG_LABEL[m.tag]}</Chip>
      </div>
      <p className="rounded-2xl bg-s2 p-4 text-sm leading-relaxed">{m.text}</p>
      {m.tag === "Needs a human" && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-red/15 p-3 text-[13px] text-red"
        >
          <Icon
            name="warning"
            size={16}
            className="mt-0.5"
          />
          The agent flagged this message as needing your own answer. Write the reply yourself before
          sending.
        </div>
      )}
      {m.done && m.reply ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-t3">Balasan terkirim</span>
          <p className="rounded-2xl bg-blue/15 p-4 text-sm">{m.reply}</p>
          <div>
            <Button
              size="sm"
              variant="quiet"
              icon="undo"
              onClick={() => state.mutate({ id: m.id, done: false })}
            >
              Reopen
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 text-[13px] text-t2">
            <Icon
              name="wand"
              size={15}
              className="text-blue2"
            />
            Draft from Claude. Edit before sending.
          </div>
          <label
            htmlFor="reply"
            className="sr-only"
          >
            Balasan
          </label>
          <textarea
            id="reply"
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="resize-none rounded-xl border border-transparent bg-s2 p-3.5 text-sm outline-none focus:border-blue2"
          />
          <div className="flex gap-2">
            <Button
              variant="primary"
              icon="send"
              onClick={send}
              disabled={reply.isPending || !text.trim()}
            >
              {reply.isPending ? "Sending..." : "Send reply"}
            </Button>
            <Button
              variant="quiet"
              onClick={() => setText(m.suggestedReply)}
              disabled={text === m.suggestedReply}
            >
              Restore draft
            </Button>
            <span className="flex-1" />
            <Button
              variant="quiet"
              icon="check"
              onClick={() => state.mutate({ id: m.id, done: true })}
            >
              Done without replying
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
