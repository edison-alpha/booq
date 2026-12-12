"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useMoveShort } from "@/lib/api/hooks";
import { STAGES, type Job, type Short, type Stage } from "@/lib/api/types";
import { STAGE_COLOR } from "@/lib/pipeline-meta";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { ProgressBar } from "@/components/progress/progress-bar";
import { StatusTag } from "@/components/status-badge/status-tag";
import { openOnClick } from "@/lib/row-nav";
import { FragmentRows } from "@/modules/Pipeline/shared/fragment-rows";
import { Owners } from "@/modules/Pipeline/shared/owners";
import { dueText } from "@/modules/Pipeline/utils/helpers";
import { RowMenu } from "@/modules/Pipeline/shared/row-menu";

export function ListView({
  shorts,
  jobs,
  onAdd,
}: {
  shorts: Short[];
  jobs: Map<string, Job>;
  onAdd: (s: Stage) => void;
}) {
  const router = useRouter();
  const [more, setMore] = useState<Record<string, boolean>>({});
  const move = useMoveShort();
  return (
    <div className="overflow-x-auto rounded-card bg-s1">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-xs text-t3">
            <th className="px-4 py-3 font-medium">Short</th>
            <th className="px-2 py-3 font-medium">Stage</th>
            <th className="px-2 py-3 font-medium max-md:hidden">Platforms</th>
            <th className="px-2 py-3 font-medium">Owner</th>
            <th className="px-2 py-3 font-medium max-md:hidden">Due</th>
            <th className="px-2 py-3 font-medium max-lg:hidden">Progress</th>
            <th className="px-2 py-3 font-medium max-lg:hidden">Notes</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {STAGES.filter((st) => shorts.some((s) => s.stage === st)).map((st) => {
            const l = shorts.filter((s) => s.stage === st);
            const rows = more[st] ? l : l.slice(0, 2);
            return (
              <FragmentRows key={st}>
                <tr className="bg-s2/50">
                  <td
                    colSpan={7}
                    className="px-4 py-2.5"
                  >
                    <span className="inline-flex items-center gap-2">
                      <i
                        className="size-2 rounded-full"
                        style={{ background: STAGE_COLOR[st] }}
                      />
                      <b>{st}</b>
                      <span className="text-t3">{l.length}</span>
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Button
                      size="sm"
                      variant="quiet"
                      icon="plus"
                      onClick={() => onAdd(st)}
                    >
                      Add short
                    </Button>
                  </td>
                </tr>
                {rows.map((s) => {
                  const j = s.currentJobId ? jobs.get(s.currentJobId) : undefined;
                  const p = ["Published", "Scheduled", "Ready to post"].includes(s.stage)
                    ? 1
                    : (j?.progress ?? s.draftProgress ?? 0);
                  return (
                    <tr
                      key={s.id}
                      onClick={openOnClick(() => router.push(`/shorts/${s.id}`))}
                      className="cursor-pointer border-t border-white/5 hover:bg-s2/40"
                    >
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/shorts/${s.id}`}
                          className="flex items-center gap-2.5"
                        >
                          <span className="size-[30px] shrink-0 overflow-hidden rounded-md bg-s3">
                            {s.cover && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={`/media/${s.cover}.jpg`}
                                alt=""
                                className="size-full object-cover"
                              />
                            )}
                          </span>
                          <span className="flex flex-col">
                            <b>{s.title}</b>
                            <span className="text-xs text-t3">
                              {s.series}
                              {s.notes ? ` · ${s.notes.slice(0, 32)}` : ""}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-2 py-2.5">
                        <Dropdown.Root>
                          <Dropdown.Trigger
                            aria-label={`Stage of ${s.title}`}
                            className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue2"
                          >
                            <StatusTag color={STAGE_COLOR[s.stage]}>
                              {s.stage}
                              <Icon
                                name="chevronDown"
                                size={11}
                                className="opacity-70"
                              />
                            </StatusTag>
                          </Dropdown.Trigger>
                          <Dropdown.Portal>
                            <Dropdown.Content
                              sideOffset={4}
                              className="z-[80] dd"
                            >
                              {STAGES.map((st2) => (
                                <Dropdown.Item
                                  key={st2}
                                  onSelect={() =>
                                    move.mutate(
                                      { id: s.id, stage: st2 },
                                      { onError: (e) => toast.error(e.message) },
                                    )
                                  }
                                  className="mi"
                                >
                                  <i
                                    className="size-2 rounded-full"
                                    style={{ background: STAGE_COLOR[st2] }}
                                  />{" "}
                                  {st2}
                                </Dropdown.Item>
                              ))}
                            </Dropdown.Content>
                          </Dropdown.Portal>
                        </Dropdown.Root>
                      </td>
                      <td className="px-2 py-2.5 max-md:hidden">
                        <PlatformLogos platforms={s.platforms} />
                      </td>
                      <td className="px-2 py-2.5">
                        <Owners
                          owners={s.owners}
                          size={22}
                        />
                      </td>
                      <td className="px-2 py-2.5 max-md:hidden">{dueText(s)}</td>
                      <td className="px-2 py-2.5 max-lg:hidden">
                        <div className="flex w-[120px] items-center gap-2">
                          <ProgressBar
                            value={p}
                            color="#fff"
                            height={4}
                          />
                          <span className="text-xs">{Math.round(p * 100)}%</span>
                        </div>
                      </td>
                      <td className="px-2 py-2.5 max-lg:hidden">
                        <span className="inline-flex items-center gap-1 text-xs text-t3">
                          <Icon
                            name="message"
                            size={12}
                          />
                          {s.commentCount}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <RowMenu s={s} />
                      </td>
                    </tr>
                  );
                })}
                {l.length > 2 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-1"
                    >
                      <button
                        onClick={() => setMore((m) => ({ ...m, [st]: !m[st] }))}
                        className="rounded-lg px-2 py-1 text-[13px] text-t2 hover:bg-s2"
                      >
                        {more[st] ? "Show less" : `Show ${l.length - 2} more`}
                      </button>
                    </td>
                  </tr>
                )}
              </FragmentRows>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
