"use client";

import Link from "next/link";
import { toast } from "sonner";
import type { AgentMessage } from "@/lib/api/types";
import { Button, IconButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Chip } from "@/components/badge/chip";
import { Infinity } from "@/modules/Agent/shared/infinity";

export function AgentBubble({ m, onAdd }: { m: AgentMessage; onAdd: (i: number | "all") => void }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue/15 text-blue2">
        <Icon
          name="bot"
          size={18}
        />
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
              <li
                key={i}
                className="flex items-center gap-2"
              >
                <Icon
                  name="check"
                  size={14}
                  className="text-t3"
                />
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
              <Icon
                name="bulb"
                size={15}
              />
              <b className="flex-1 text-[13px]">{m.ideas.length} short ideas</b>
              {m.ideas.some((x) => !x.added) ? (
                <Button
                  size="sm"
                  icon="plus"
                  onClick={() => onAdd("all")}
                >
                  Add all to Ideas
                </Button>
              ) : (
                <Chip tone="green">All added</Chip>
              )}
            </div>
            {m.ideas.map((x, i) => (
              <div
                key={i}
                className="flex items-center gap-2 py-1 text-[13px]"
              >
                <Chip tone="blue">{x.series}</Chip>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{x.title}</span>
                  {x.notes && <span className="line-clamp-2 text-xs text-t3">{x.notes}</span>}
                  {x.assetIds && x.assetIds.length > 0 && (
                    <span className="text-xs text-t3">
                      {x.assetIds.length} reference {x.assetIds.length > 1 ? "pictures" : "picture"}{" "}
                      attached
                    </span>
                  )}
                </span>
                {x.added ? (
                  <span className="flex items-center gap-1 text-xs text-t3">
                    <Icon
                      name="check"
                      size={13}
                    />
                    Added
                  </span>
                ) : (
                  <Button
                    size="sm"
                    variant="quiet"
                    icon="plus"
                    onClick={() => onAdd(i)}
                  >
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
              <Icon
                name="layers"
                size={15}
              />
              <b className="flex-1 text-[13px]">Storyboard · {m.storyboards.length} shorts</b>
              <span className="text-xs text-t3">
                {m.storyboards.reduce((n, b) => n + b.scenes, 0)} scenes
              </span>
            </div>
            {m.storyboards.map((b) => (
              <div
                key={b.title}
                className="flex items-center gap-2 py-1 text-[13px]"
              >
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
              <Link
                key={l.href}
                href={l.href}
              >
                <Button
                  size="sm"
                  icon="arrowRight"
                >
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
