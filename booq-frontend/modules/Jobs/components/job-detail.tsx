"use client";

import { useUi } from "@/lib/stores/ui-store";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useJob, useJobAction } from "@/lib/api/hooks";
import type { RevisionScope } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Poster } from "@/components/media/poster";
import { BackLink } from "@/components/layout/back-link";
import { KV } from "@/components/layout/kv";
import { NotFound } from "@/components/not-found/not-found";
import { SectionHead } from "@/components/layout/section-head";
import { Card } from "@/components/card/card";
import { Chip } from "@/components/badge/chip";
import { PageHead } from "@/components/layout/page-head";
import { ProgressBar } from "@/components/progress/progress-bar";
import { Skeleton } from "@/components/loading/skeleton";
import { StatusPill } from "@/components/status-badge/status-pill";
import { ErrorState } from "@/components/empty/error-state";
import { ApiError } from "@/lib/api/error";
import { ACTIVE_STATUSES, JOB_STATUS, JOB_TYPE, relative } from "@/lib/job-meta";
import { RevisionDialog } from "@/modules/Jobs/components/revision-dialog";
import { STEP_TONE } from "@/modules/Jobs/utils/constant";

export function JobDetailView({ id }: { id: string }) {
  const workspaceName = useUi((u) => u.workspace);
  const q = useJob(id);
  const action = useJobAction();
  const router = useRouter();
  const [revision, setRevision] = useState<RevisionScope | null>(null);

  if (q.isPending)
    return (
      <div
        className="flex flex-col gap-4"
        aria-busy="true"
        aria-label="Loading"
      >
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-96" />
      </div>
    );
  if (q.error instanceof ApiError && q.error.status === 404)
    return (
      <NotFound
        what="Job"
        backHref="/jobs"
        backLabel="Jobs"
      />
    );
  if (q.isError)
    return (
      <ErrorState
        message={q.error.message}
        onRetry={() => q.refetch()}
      />
    );

  const j = q.data;
  const status = JOB_STATUS[j.status];
  const running = ACTIVE_STATUSES.includes(j.status);
  const pct = Math.round(j.progress * 100);
  const run = (a: "retry" | "cancel") =>
    action.mutate(
      { id: j.id, action: a },
      {
        onSuccess: () => toast.success(a === "retry" ? "Job queued again." : "Job canceled."),
        onError: (e) => toast.error(e.message),
      },
    );

  return (
    <>
      <BackLink href="/jobs">Jobs</BackLink>
      <div className="flex flex-wrap items-center gap-2">
        <Chip>{j.displayId}</Chip>
        <Chip tone="blue">{JOB_TYPE[j.type]}</Chip>
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
      </div>
      <PageHead
        title={j.shortTitle ?? j.displayId}
        subtitle={`Started by ${j.owner} · revision ${j.revisionNo} of this job`}
        actions={
          <div className="flex gap-2">
            <IconButton
              icon="copy"
              label="Copy link"
              onClick={() =>
                navigator.clipboard.writeText(location.href).then(
                  () => toast.success("Link copied."),
                  () => toast.error("Could not copy the link."),
                )
              }
            />
            <Dropdown.Root>
              <Dropdown.Trigger
                aria-label="More actions"
                className="grid size-9 place-items-center rounded-full bg-s2 outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2"
              >
                <Icon
                  name="more"
                  size={16}
                />
              </Dropdown.Trigger>
              <Dropdown.Portal>
                <Dropdown.Content
                  align="end"
                  sideOffset={6}
                  className="dd z-[170]"
                >
                  {j.shortId && (
                    <Dropdown.Item
                      className="mi"
                      onSelect={() => router.push(`/shorts/${j.shortId}`)}
                    >
                      <Icon
                        name="film"
                        size={15}
                      />{" "}
                      Open short
                    </Dropdown.Item>
                  )}
                  <Dropdown.Item
                    className="mi"
                    onSelect={() => setRevision("hook")}
                  >
                    <Icon
                      name="undo"
                      size={15}
                    />{" "}
                    Request revision
                  </Dropdown.Item>
                  {j.status === "failed" && (
                    <Dropdown.Item
                      className="mi"
                      onSelect={() => run("retry")}
                    >
                      <Icon
                        name="refresh"
                        size={15}
                      />{" "}
                      Fix and re-render
                    </Dropdown.Item>
                  )}
                  {running && (
                    <Dropdown.Item
                      className="mi text-red"
                      onSelect={() => run("cancel")}
                    >
                      <Icon
                        name="close"
                        size={15}
                      />{" "}
                      Cancel job
                    </Dropdown.Item>
                  )}
                </Dropdown.Content>
              </Dropdown.Portal>
            </Dropdown.Root>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card className="gap-5">
          <div className="flex flex-wrap gap-5">
            {running ? (
              <Poster
                seed={j.id}
                width={200}
                height={356}
                radius={16}
                generating={`${j.type === "re_render" ? "Creating shot" : "Creating video"} · ${pct}%`}
              />
            ) : (
              <Poster
                seed={j.id}
                width={200}
                height={356}
                radius={16}
                empty
              />
            )}
            <div className="flex min-w-60 flex-1 flex-col gap-2">
              <KV label="Workspace">{workspaceName}</KV>
              <KV label="Script">
                <Logo
                  name="Claude"
                  size={14}
                />{" "}
                Claude
              </KV>
              <KV label="Voice">
                <Logo
                  name="ElevenLabs"
                  size={14}
                />{" "}
                ElevenLabs · Rina
              </KV>
              <KV label="Video">3D set from code · {j.shotCount} shots</KV>
              <KV label="Target">
                <PlatformLogos platforms={j.platforms} />
                {j.platforms.join(", ")}
              </KV>
              <KV label="Cost">${j.costUsd.toFixed(2)}</KV>
              <div className="mt-2 flex items-center text-[13px]">
                <span className="flex-1 text-t2">Overall progress</span>
                <b>
                  {pct}%
                  {j.status === "running"
                    ? ` · about ${Math.max(1, Math.round((1 - j.progress) * 8))} min left`
                    : ""}
                </b>
              </div>
              <ProgressBar
                value={j.progress}
                tone={j.status === "failed" ? "red" : "blue"}
              />
            </div>
          </div>

          <ol
            className="flex flex-col rounded-[20px] bg-s2 p-5"
            aria-label="Job steps"
          >
            {j.steps.map((s, k) => (
              <li
                key={s.name}
                className="relative flex items-start gap-3 py-2.5 before:absolute before:bottom-[-4px] before:left-[11px] before:top-9 before:w-0.5 before:bg-s4 last:before:hidden"
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full",
                    STEP_TONE[s.status],
                  )}
                >
                  <Icon
                    name={
                      s.status === "done"
                        ? "check"
                        : s.status === "failed"
                          ? "warning"
                          : s.status === "running"
                            ? "refresh"
                            : "clock"
                    }
                    size={14}
                    className={s.status === "running" ? "animate-spin" : ""}
                  />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-[13px]">
                      {k + 1}. {s.name}
                    </b>
                    {s.status === "failed" && <Chip tone="red">Failed</Chip>}
                    {s.status === "running" && <Chip tone="blue">Running</Chip>}
                    {s.status === "waiting" && <Chip tone="amber">Waiting for you</Chip>}
                    {k === 2 && j.revisionNo > 1 && (
                      <Chip tone="amber">Revised in v{j.revisionNo}</Chip>
                    )}
                  </div>
                  <span className="text-xs text-t2">{s.detail}</span>
                  {s.status === "running" && (
                    <ProgressBar
                      value={j.progress}
                      height={3}
                    />
                  )}
                </div>
                <span className="hidden font-mono text-xs text-t3 sm:block">
                  {s.duration ?? "–"}
                </span>
                {s.status === "done" && (
                  <Button
                    size="sm"
                    variant="quiet"
                    icon="undo"
                    className="shrink-0"
                    onClick={() =>
                      setRevision(
                        s.name === "Script"
                          ? "hook"
                          : s.name === "Voice-over"
                            ? "voice"
                            : s.name === "Caption"
                              ? "captions"
                              : "shots",
                      )
                    }
                  >
                    Revise
                  </Button>
                )}
              </li>
            ))}
          </ol>

          <div>
            <div className="mb-2 flex items-center">
              <b className="flex-1">Shots</b>
              <span className="text-xs text-t3">Click a shot to revise it</span>
            </div>
            <div
              className="flex gap-1.5 overflow-x-auto pb-1"
              role="list"
            >
              {Array.from({ length: j.shotCount }, (_, i) => {
                const ready = i < j.currentShot - (running ? 1 : 0);
                return (
                  <button
                    key={i}
                    role="listitem"
                    onClick={() => setRevision("shot")}
                    className="shrink-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue2"
                    aria-label={`Shot ${i + 1}`}
                  >
                    <span className="relative block">
                      <Poster
                        seed={`${j.id}-${i}`}
                        width={52}
                        height={92}
                        radius={8}
                        empty={!ready}
                        generating={running && i === j.currentShot - 1 ? "" : undefined}
                      />
                      <span className="absolute bottom-0.5 left-1 text-[10px] font-semibold text-white [text-shadow:0_1px_3px_#000]">
                        {i + 1}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <b>Revision history</b>
            {j.revisions.length === 0 && (
              <span className="text-[13px] text-t3">No revisions yet.</span>
            )}
            {j.revisions.map((r) => (
              <motion.div
                key={r.id}
                layout
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-start gap-2.5"
              >
                <Chip>{r.version}</Chip>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[13px]">{r.instruction}</span>
                  <span className="text-xs text-t3">
                    {r.author} · {relative(r.at)}
                  </span>
                </div>
                <Chip
                  tone={
                    r.status === "Pending" ? "amber" : r.status === "Applied" ? "green" : "gray"
                  }
                >
                  {r.status}
                </Chip>
              </motion.div>
            ))}
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <SectionHead title="Actions" />
            <div className="flex flex-col gap-2">
              {j.status === "failed" && (
                <Button
                  variant="primary"
                  icon="refresh"
                  onClick={() => run("retry")}
                  disabled={action.isPending}
                >
                  Fix and re-render
                </Button>
              )}
              {j.status !== "failed" && (
                <Button
                  variant="primary"
                  icon="undo"
                  onClick={() => setRevision("hook")}
                >
                  Request revision
                </Button>
              )}
              {j.shortId && (
                <Link href={`/shorts/${j.shortId}`}>
                  <Button
                    className="w-full"
                    icon="film"
                  >
                    Open short
                  </Button>
                </Link>
              )}
              {running && (
                <Button
                  variant="danger"
                  icon="close"
                  onClick={() => run("cancel")}
                  disabled={action.isPending}
                >
                  Cancel job
                </Button>
              )}
            </div>
          </Card>
          {j.shortId && (
            <Card>
              <SectionHead
                title="Short"
                subtitle="In the content pipeline"
              />
              <Link
                href={`/shorts/${j.shortId}`}
                className="flex items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-blue2"
              >
                <Poster
                  seed={j.shortId}
                  width={40}
                  height={52}
                  radius={8}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <b className="truncate text-[13px]">{j.shortTitle}</b>
                  <span className="text-xs text-t3">{j.displayId}</span>
                </span>
                <Icon
                  name="chevronRight"
                  size={16}
                  className="text-t3"
                />
              </Link>
            </Card>
          )}
          {j.errorDetail && (
            <Card className="border border-red/30">
              <SectionHead
                title="Why it failed"
                subtitle={j.errorCode ?? undefined}
              />
              <p className="text-[13px] text-t2">{j.errorDetail}</p>
            </Card>
          )}
          <Card>
            <SectionHead
              title="Log"
              subtitle="Newest first"
            />
            <ul className="flex flex-col gap-2.5">
              {j.log.map((l, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-[13px]"
                >
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-blue2" />
                  <span className="flex-1 text-t2">{l.text}</span>
                  <span className="text-xs text-t3">{relative(l.at)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <RevisionDialog
        key={revision ?? "none"}
        jobId={j.id}
        open={revision !== null}
        initialScope={revision ?? "hook"}
        onClose={() => setRevision(null)}
      />
    </>
  );
}
