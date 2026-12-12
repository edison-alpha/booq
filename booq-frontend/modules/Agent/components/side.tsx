"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useAgent, useAgentMutations } from "@/lib/api/hooks";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Toggle } from "@/components/toggle/toggle";
import { Chip } from "@/components/badge/chip";

export function Side() {
  const q = useAgent();
  const { decide } = useAgentMutations();
  const [perm, setPerm] = useState({ post: true, spend: true, read: true, reply: false });
  const pending = (q.data?.tasks ?? []).filter((t) => !t.done);
  return (
    <aside
      className="flex w-full shrink-0 flex-col gap-3 overflow-y-auto border-line p-4 max-lg:max-h-[45vh] max-lg:border-t lg:w-[330px] lg:border-l"
      aria-label="Agent panel"
    >
      <section className="flex flex-col gap-2.5 rounded-card bg-s1 p-4">
        <div className="flex items-center gap-2">
          <b className="flex-1 text-sm">Needs your approval</b>
          <Chip tone={pending.length ? "amber" : "gray"}>{pending.length}</Chip>
        </div>
        {pending.length === 0 ? (
          <span className="text-[13px] text-t3">
            Nothing waiting. The agent asks here before it acts.
          </span>
        ) : (
          pending.map((t) => (
            <div
              key={t.id}
              className="flex flex-col gap-2 rounded-xl bg-s2 p-3"
            >
              <div className="flex items-start gap-2">
                <PlatformLogos
                  platforms={[t.platform]}
                  size={16}
                />
                <b className="flex-1 text-[13px]">{t.title}</b>
              </div>
              <span className="text-xs text-t3">{t.detail}</span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  icon="check"
                  onClick={() =>
                    decide.mutate(
                      { id: t.id, decision: "approve" },
                      {
                        onSuccess: () => toast.success("Approved. The agent did it."),
                        onError: (e) => toast.error(e.message),
                      },
                    )
                  }
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="quiet"
                  onClick={() =>
                    decide.mutate(
                      { id: t.id, decision: "dismiss" },
                      { onSuccess: () => toast("Declined") },
                    )
                  }
                >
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
          <div
            key={n as string}
            className="flex items-center gap-2.5"
          >
            <span className="grid size-[30px] place-items-center rounded-lg bg-s2">
              <Icon
                name={ic as "kanban"}
                size={16}
              />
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
        {(
          [
            ["post", "Ask before posting"],
            ["spend", "Ask before spending over 100 credits"],
            ["read", "Read comments and DMs"],
            ["reply", "Send replies without asking"],
          ] as const
        ).map(([k, t]) => (
          <div
            key={k}
            className="flex items-center gap-2 text-[13px]"
          >
            <span className="flex-1 text-t2">{t}</span>
            <Toggle
              label={t}
              checked={perm[k]}
              onChange={(v) => setPerm((p) => ({ ...p, [k]: v }))}
            />
          </div>
        ))}
      </section>
    </aside>
  );
}
