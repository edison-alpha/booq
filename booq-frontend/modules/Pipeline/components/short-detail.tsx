"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useMoveShort, useShort } from "@/lib/api/hooks";
import { downloadAssets, useShortVideo } from "@/lib/api/connect";
import { ApiError } from "@/lib/api/error";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { BackLink } from "@/components/layout/back-link";
import { KV } from "@/components/layout/kv";
import { NotFound } from "@/components/not-found/not-found";
import { SectionHead } from "@/components/layout/section-head";
import { Poster } from "@/components/media/poster";
import { Avatar } from "@/components/avatar/avatar";
import { Card } from "@/components/card/card";
import { Chip } from "@/components/badge/chip";
import { PageHead } from "@/components/layout/page-head";
import { ProgressBar } from "@/components/progress/progress-bar";
import { Skeleton } from "@/components/loading/skeleton";
import { StatusPill } from "@/components/status-badge/status-pill";
import { ErrorState } from "@/components/empty/error-state";
import { JOB_STATUS, JOB_TYPE, relative } from "@/lib/job-meta";
import { NEXT, POST_STATUS, STAGE_TONE } from "@/modules/Pipeline/utils/constant";
import { liveText } from "@/modules/Pipeline/utils/helpers";
import { lengthLabel } from "@/modules/Script/utils/helpers";
import { PublishedStats } from "@/modules/Pipeline/components/published-stats";

export function ShortDetailView({ id }: { id: string }) {
  const q = useShort(id);
  const video = useShortVideo(id);
  const move = useMoveShort();
  const router = useRouter();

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
        what="Short"
        backHref="/pipeline"
        backLabel="Content pipeline"
      />
    );
  if (q.isError)
    return (
      <ErrorState
        message={q.error.message}
        onRetry={() => q.refetch()}
      />
    );

  const s = q.data;
  const next = NEXT[s.stage];

  const advance = () => {
    if (!next) return;
    if (next.to === "job")
      return s.job ? router.push(`/jobs/${s.job.id}`) : toast.error("This short has no job yet.");
    if (next.to === "composer") return router.push("/composer");
    if (next.to === "analytics") return router.push("/analytics");
    move.mutate(
      { id: s.id, stage: next.to },
      {
        onSuccess: () => toast.success(`Dipindah ke ${next.to}.`),
        onError: (e) => toast.error(e.message),
      },
    );
  };

  return (
    <>
      <BackLink href="/pipeline">Content pipeline</BackLink>
      <div className="flex flex-wrap items-center gap-2">
        {s.series && <Chip tone="blue">{s.series}</Chip>}
        <StatusPill tone={STAGE_TONE[s.stage]}>{s.stage}</StatusPill>
        <span className="font-mono text-xs text-t3">{s.displayId}</span>
      </div>
      <PageHead
        title={s.title}
        subtitle={`${s.owners.length ? `Owned by ${s.owners.join(", ")}` : "No owner yet"} · ${liveText(s)}`}
        actions={
          <>
            <Link href={`/script?short=${s.id}`}>
              <Button icon="script">Script</Button>
            </Link>
            {next && (
              <Button
                variant="primary"
                icon={next.icon}
                onClick={advance}
                disabled={move.isPending}
              >
                {next.label}
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="flex flex-col gap-4">
          {s.job && ["running", "queued"].includes(s.job.status) ? (
            <Poster
              seed={s.id}
              height={440}
              radius={20}
              generating={`Creating video · ${Math.round(s.job.progress * 100)}%`}
            />
          ) : video.data?.url ? (
            <div className="flex flex-col gap-2">
              <video
                src={video.data.url}
                controls
                preload="metadata"
                className="max-h-[440px] w-full rounded-[20px] bg-black"
              />
              <Button
                icon="download"
                onClick={() =>
                  downloadAssets([video.data!.assetId!]).catch((e: Error) => toast.error(e.message))
                }
              >
                Download video
              </Button>
            </div>
          ) : video.isPending ? (
            <Skeleton className="h-[440px]" />
          ) : (
            <div
              role="alert"
              className="flex h-[440px] flex-col items-center justify-center gap-2 rounded-[20px] bg-s2 p-6 text-center"
            >
              <b className="text-[14px]">No video file yet</b>
              <span className="text-[13px] text-t2">
                {s.stage === "Ready to post" || s.stage === "Scheduled" || s.stage === "Published"
                  ? "This short is marked ready, but no rendered video is attached. Render it from the script studio, or attach a file in the Composer."
                  : "Render the video from the script studio, then it plays here."}
              </span>
            </div>
          )}
          <Card>
            <SectionHead title="Detail" />
            <KV label="Stage">{s.stage}</KV>
            <KV label="Seri">{s.series ?? "-"}</KV>
            <KV label="Platform">
              <PlatformLogos platforms={s.platforms} />
            </KV>
            <KV label="Owner">
              {s.owners.length
                ? s.owners.map((o) => (
                    <Avatar
                      key={o}
                      name={o}
                      size={22}
                    />
                  ))
                : "-"}
            </KV>
            <KV label="Duration">{lengthLabel(s.lengthSec)}</KV>
            <KV label="Komentar">{s.commentCount}</KV>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {s.job && (
            <Card>
              <SectionHead
                title="Job produksi"
                subtitle={`${s.job.displayId} · ${JOB_TYPE[s.job.type]}`}
                actions={
                  <StatusPill tone={JOB_STATUS[s.job.status].tone}>
                    {JOB_STATUS[s.job.status].label}
                  </StatusPill>
                }
              />
              <span className="text-[13px] text-t2">{s.job.currentStep}</span>
              <ProgressBar
                value={s.job.progress}
                tone={s.job.status === "failed" ? "red" : "blue"}
              />
              <div>
                <Link href={`/jobs/${s.job.id}`}>
                  <Button
                    size="sm"
                    icon="arrowUpRight"
                  >
                    Open job
                  </Button>
                </Link>
              </div>
            </Card>
          )}

          {s.stage === "Published" && s.views != null && <PublishedStats s={s} />}

          <Card>
            <SectionHead
              title="Script"
              subtitle="Hook, beats and call to action"
              actions={
                <Link href={`/script?short=${s.id}`}>
                  <Button size="sm">Open in Script Studio</Button>
                </Link>
              }
            />
            {s.script.length === 0 ? (
              <span className="text-[13px] text-t2">
                {s.notes || "Just an idea so far. Claude can write the first draft."}
              </span>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {s.script.map((b, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-[13px]"
                  >
                    <Chip tone={b.kind === "Hook" ? "blue" : b.kind === "CTA" ? "green" : "gray"}>
                      {b.kind === "Beat" ? `Beat ${i}` : b.kind}
                    </Chip>
                    <span className="flex-1">{b.text}</span>
                    <span className="font-mono text-xs text-t3">{b.at}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <SectionHead
              title="Posting"
              subtitle={
                s.posts.length ? `${s.posts.length} on the calendar` : "Not on the calendar yet"
              }
            />
            {s.posts.length === 0 ? (
              <span className="text-[13px] text-t3">
                Approve the short to put it on the calendar.
              </span>
            ) : (
              <ul className="flex flex-col gap-2">
                {s.posts.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center gap-2.5 rounded-xl bg-s2 px-3 py-2 text-[13px]"
                  >
                    <PlatformLogos platforms={[p.platform]} />
                    <span className="flex-1">
                      {p.platform} ·{" "}
                      {new Date(p.scheduledAt).toLocaleString("en-US", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <StatusPill tone={POST_STATUS[p.status][1]}>
                      {POST_STATUS[p.status][0]}
                    </StatusPill>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <SectionHead title="Aktivitas" />
            <ul className="flex flex-col gap-2">
              {s.activity.map((a, i) => (
                <li
                  key={i}
                  className="flex items-center gap-2 text-[13px]"
                >
                  <Icon
                    name="check"
                    size={12}
                    className="text-blue2"
                  />
                  <span className="flex-1 text-t2">{a.text}</span>
                  <span className="text-xs text-t3">{relative(a.at)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
