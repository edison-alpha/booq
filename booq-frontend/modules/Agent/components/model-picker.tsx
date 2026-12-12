"use client";

import * as Popover from "@radix-ui/react-popover";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";
import type { Provider } from "@/modules/Agent/@types/type";
import { provOf } from "@/modules/Agent/utils/helpers";
import { EFFORTS, MODELS, PROVIDERS } from "@/modules/Agent/utils/constant";

export function ModelPicker({
  model,
  effort,
  onModel,
  onEffort,
}: {
  model: string;
  effort: string;
  onModel: (m: string) => void;
  onEffort: (e: string) => void;
}) {
  const [prov, setProv] = useState<Provider>(provOf(model));
  const [q, setQ] = useState("");
  const list = MODELS[prov].filter((m) => m.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Popover.Root
      onOpenChange={(o) => {
        if (o) {
          setProv(provOf(model));
          setQ("");
        }
      }}
    >
      <Popover.Trigger
        className="inline-flex h-[34px] max-w-[180px] items-center gap-1 rounded-[17px] pl-2.5 pr-2 text-[13px] text-t2 outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2 max-sm:max-w-[120px]"
        aria-label="Choose model"
      >
        <span className="truncate">{model}</span>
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
          className="z-[170] flex min-h-[220px] w-[min(420px,calc(100vw-16px))] overflow-hidden rounded-2xl border border-s4 bg-s2 shadow-pop outline-none"
        >
          <div
            className="flex flex-col gap-1.5 border-r border-s3 bg-s1 px-2 py-2.5"
            role="tablist"
            aria-label="Provider"
          >
            {PROVIDERS.map((p) => (
              <button
                key={p}
                type="button"
                role="tab"
                aria-selected={p === prov}
                title={p}
                aria-label={p}
                onClick={() => setProv(p)}
                className={cn(
                  "grid size-[38px] place-items-center rounded-[11px] outline-none focus-visible:ring-2 focus-visible:ring-blue2",
                  p === prov ? "bg-s3" : "opacity-55 hover:bg-s2 hover:opacity-90",
                )}
              >
                <Logo
                  name={p}
                  size={20}
                />
              </button>
            ))}
          </div>
          <div className="min-w-0 flex-1 p-2">
            <div className="flex items-center gap-2 px-1.5 pb-2 pt-1 text-[13px]">
              <b>Models</b>
              <span className="flex-1" />
              <label className="inline-flex items-center gap-1.5 text-xs text-t3">
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Quick search"
                  aria-label="Search models"
                  className="w-[92px] bg-transparent text-right text-xs text-t1 outline-none placeholder:text-t3"
                />
                <Icon
                  name="search"
                  size={14}
                />
              </label>
            </div>
            <div
              role="radiogroup"
              aria-label="Model"
              className="flex flex-col gap-0.5"
            >
              {list.map((m) => {
                const on = m === model;
                return (
                  <div
                    key={m}
                    className={cn(
                      "relative flex h-[42px] items-center gap-2.5 rounded-[11px] px-2.5 text-[13px] hover:bg-s3",
                      on && "bg-s3",
                    )}
                  >
                    <Popover.Close asChild>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onModel(m)}
                        className="flex h-full min-w-0 flex-1 items-center gap-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-blue2"
                      >
                        <Logo
                          name={prov}
                          size={18}
                        />
                        <span className="flex-1 truncate">{m}</span>
                        <span
                          className={cn(
                            "size-4 shrink-0 rounded-full border-[1.5px]",
                            on
                              ? "border-t1 bg-[radial-gradient(var(--t1)_0_3.5px,transparent_4px)]"
                              : "border-s4",
                          )}
                        />
                      </button>
                    </Popover.Close>
                    {on && (
                      <button
                        type="button"
                        onClick={() =>
                          onEffort(
                            EFFORTS[
                              (EFFORTS.indexOf(effort as (typeof EFFORTS)[number]) + 1) %
                                EFFORTS.length
                            ],
                          )
                        }
                        aria-label={`Effort: ${effort}. Click to change`}
                        className="absolute right-9 inline-flex h-6 items-center gap-0.5 rounded-xl bg-s4 pl-2.5 pr-1.5 text-xs text-t2 outline-none hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2"
                      >
                        {effort}
                        <Icon
                          name="chevronRight"
                          size={12}
                        />
                      </button>
                    )}
                  </div>
                );
              })}
              {list.length === 0 && (
                <span className="px-2.5 py-4 text-[13px] text-t3">No model matches.</span>
              )}
            </div>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
