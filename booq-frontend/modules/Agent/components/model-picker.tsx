"use client";

import * as Popover from "@radix-ui/react-popover";
import Link from "next/link";
import { cn } from "@/lib/cn";
import type { AgentModel } from "@/lib/api/types";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";

export const modelKey = (m: AgentModel) => `${m.provider}:${m.id}`;

/** The models the server can really call right now: Claude from its API key, Hermes from its signed-in provider. */
export function ModelPicker({
  models,
  note,
  value,
  loading,
  onChange,
}: {
  models: AgentModel[];
  note: string | null;
  value: string | null;
  loading: boolean;
  onChange: (key: string) => void;
}) {
  const cur = models.find((m) => modelKey(m) === value) ?? models[0];
  return (
    <Popover.Root>
      <Popover.Trigger
        className="inline-flex h-[34px] max-w-[220px] items-center gap-1 rounded-[17px] pl-2.5 pr-2 text-[13px] text-t2 outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2 max-sm:max-w-[130px]"
        aria-label="Choose model"
      >
        <span className="truncate">
          {loading ? "Loading models..." : (cur?.label ?? "No model")}
        </span>
        <Icon
          name="chevronDown"
          size={14}
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="end"
          sideOffset={8}
          className="z-[170] flex w-[min(360px,calc(100vw-16px))] flex-col gap-0.5 overflow-hidden rounded-2xl border border-s4 bg-s2 p-2 shadow-pop outline-none"
        >
          <div className="px-1.5 pb-1.5 pt-1 text-[13px]">
            <b>Models</b>
          </div>
          <div
            role="radiogroup"
            aria-label="Model"
            className="flex max-h-[320px] flex-col gap-0.5 overflow-y-auto"
          >
            {models.map((m) => {
              const on = !!cur && modelKey(m) === modelKey(cur);
              return (
                <Popover.Close
                  asChild
                  key={modelKey(m)}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => onChange(modelKey(m))}
                    className={cn(
                      "flex h-[42px] items-center gap-2.5 rounded-[11px] px-2.5 text-left text-[13px] outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2",
                      on && "bg-s3",
                    )}
                  >
                    <Logo
                      name={m.provider === "claude" ? "Claude" : "MCP"}
                      size={18}
                    />
                    <span className="flex-1 truncate">{m.label}</span>
                    {on && (
                      <Icon
                        name="check"
                        size={14}
                      />
                    )}
                  </button>
                </Popover.Close>
              );
            })}
          </div>
          {models.length === 0 && (
            <span className="px-2.5 py-3 text-[13px] text-t2">
              {note ?? "No model is available."}
            </span>
          )}
          <Link
            href="/integrations"
            className="mt-1 px-2.5 py-2 text-xs text-blue2 hover:underline"
          >
            Connect more models in Integrations
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
