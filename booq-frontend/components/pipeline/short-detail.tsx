"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useMoveShort, useShort } from "@/lib/api/hooks";
import { ApiError } from "@/lib/api/error";
import type { ShortDetail, Stage } from "@/lib/api/types";
import { Button } from "@/components/ui/button";
import { Icon, PlatformLogos } from "@/components/ui/icon";
import { BackLink, KV, NotFound, SectionHead } from "@/components/ui/layout";
import { Poster } from "@/components/ui/media";
import { Avatar, Card, Chip, PageHead, ProgressBar, Skeleton, StatusPill } from "@/components/ui/primitives";
import { ErrorState } from "@/components/ui/states";
import { JOB_STATUS, JOB_TYPE, relative } from "@/components/jobs/job-meta";

const STAGE_TONE = { Ideas: "gray", Scripting: "violet", Producing: "blue", "Needs revision": "amber", "Ready to post": "cyan", Scheduled: "blue", Published: "green" } as const;

const POST_STATUS = {
  scheduled: ["Scheduled", "blue"],
  published: ["Published", "green"],
  needs_approval: ["Needs approval", "amber"],
  failed: ["Failed", "red"],
  canceled: ["Canceled", "gray"],
} as const;

const NEXT: Partial<Record<Stage, { label: string; icon: "script" | "film" | "jobs" | "refresh" | "check" | "send" | "chart"; to: Stage | "job" | "composer" | "analytics" }>> = {
  Ideas: { label: "Tulis script", icon: "script", to: "Scripting" },
  Scripting: { label: "Start video job", icon: "film", to: "Producing" },
  Producing: { label: "Open job", icon: "jobs", to: "job" },
  "Needs revision": { label: "Open job", icon: "refresh", to: "job" },
  "Ready to post": { label: "Approve and schedule", icon: "check", to: "composer" },
  Scheduled: { label: "View calendar", icon: "send", to: "composer" },
  Published: { label: "View analytics", icon: "chart", to: "analytics" },
};

export function ShortDetailView({ id }: { id: string }) {
  const q = useShort(id);
  const move = useMoveShort();
  const router = useRouter();

  if (q.isPending)
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-96" />
      </div>
    );
  if (q.error instanceof ApiError && q.error.status === 404) return <NotFound what="Short" backHref="/pipeline" backLabel="Content pipeline" />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;

  const s = q.data;
  const next = NEXT[s.stage];

  const advance = () => {
    if (!next) return;
    if (next.to === "job") return s.job ? router.push(`/jobs/${s.job.id}`) : toast.error("This short has no job yet.");
    if (next.to === "composer") return router.push("/composer");
    if (next.to === "analytics") return router.push("/analytics");
    move.mutate({ id: s.id, stage: next.to }, { onSuccess: () => toast.success(`Dipindah ke ${next.to}.`), onError: (e) => toast.error(e.message) });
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
        subtitle={`${s.owners.length ? `Owned by ${s.owners.join(", ")}` : "No owner yet"} · ${dueText(s)}`}
        actions={
          <>
            <Link href={`/script?short=${s.id}`}>
              <Button icon="script">Script</Button>
            </Link>
            {next && (
              <Button variant="primary" icon={next.icon} onClick={advance} disabled={move.isPending}>
                {next.label}
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="flex flex-col gap-4">
          {s.job && ["running", "queued"].includes(s.job.status) ? (
            <Poster seed={s.id} height={440} radius={20} generating={`Creating video · ${Math.round(s.job.progress * 100)}%`} />
          ) : s.job?.status === "done" || s.stage === "Published" || s.stage === "Ready to post" || s.stage === "Scheduled" ? (
            <Poster seed={s.id} height={440} radius={20} play duration={`0:${s.lengthSec}`} />
          ) : (
            <Poster seed={s.id} height={440} radius={20} empty />
          )}
          <Card>
            <SectionHead title="Detail" />
            <KV label="Stage">{s.stage}</KV>
            <KV label="Seri">{s.series ?? "-"}</KV>
            <KV label="Platform">
              <PlatformLogos platforms={s.platforms} />
            </KV>
            <KV label="Owner">
              {s.owners.length ? s.owners.map((o) => <Avatar key={o} name={o} size={22} />) : "-"}
            </KV>
            <KV label="Duration">{s.lengthSec} seconds</KV>
            <KV label="Komentar">{s.commentCount}</KV>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {s.job && (
            <Card>
              <SectionHead
                title="Job produksi"
                subtitle={`${s.job.displayId} · ${JOB_TYPE[s.job.type]}`}
                actions={<StatusPill tone={JOB_STATUS[s.job.status].tone}>{JOB_STATUS[s.job.status].label}</StatusPill>}
              />
              <span className="text-[13px] text-t2">{s.job.currentStep}</span>
              <ProgressBar value={s.job.progress} tone={s.job.status === "failed" ? "red" : "blue"} />
              <div>
                <Link href={`/jobs/${s.job.id}`}>
                  <Button size="sm" icon="arrowUpRight">
                    Open job
                  </Button>
                </Link>
              </div>
            </Card>
          )}

          {s.stage === "Published" && s.views != null && <PublishedStats s={s} />}

          <Card>
            <SectionHead title="Script" subtitle="Hook, beats and call to action" actions={<Link href={`/script?short=${s.id}`}><Button size="sm">Open in Script Studio</Button></Link>} />
            {s.script.length === 0 ? (
              <span className="text-[13px] text-t2">{s.notes || "Just an idea so far. Claude can write the first draft."}</span>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {s.script.map((b, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-[13px]">
                    <Chip tone={b.kind === "Hook" ? "blue" : b.kind === "CTA" ? "green" : "gray"}>{b.kind === "Beat" ? `Beat ${i}` : b.kind}</Chip>
                    <span className="flex-1">{b.text}</span>
                    <span className="font-mono text-xs text-t3">{b.at}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <SectionHead title="Posting" subtitle={s.posts.length ? `${s.posts.length} on the calendar` : "Not on the calendar yet"} />
            {s.posts.length === 0 ? (
              <span className="text-[13px] text-t3">Approve the short to put it on the calendar.</span>
            ) : (
              <ul className="flex flex-col gap-2">
                {s.posts.map((p) => (
                  <li key={p.id} className="flex items-center gap-2.5 rounded-xl bg-s2 px-3 py-2 text-[13px]">
                    <PlatformLogos platforms={[p.platform]} />
                    <span className="flex-1">
                      {p.platform} · {new Date(p.scheduledAt).toLocaleString("en-US", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <StatusPill tone={POST_STATUS[p.status][1]}>{POST_STATUS[p.status][0]}</StatusPill>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <SectionHead title="Aktivitas" />
            <ul className="flex flex-col gap-2">
              {s.activity.map((a, i) => (
                <li key={i} className="flex items-center gap-2 text-[13px]">
                  <Icon name="check" size={12} className="text-blue2" />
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

function dueText(s: ShortDetail) {
  if (s.scheduledAt) return `Goes live ${new Date(s.scheduledAt).toLocaleString("en-US", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
  if (s.dueDate) return `Due ${new Date(s.dueDate).toLocaleDateString("en-US", { day: "numeric", month: "short" })}`;
  return "Tanpa tenggat";
}

function PublishedStats({ s }: { s: ShortDetail }) {
  const curve = [0, 0.3, 0.55, 0.72, 0.84, 0.93, 1].map((x, i) => ({ day: `H${i + 1}`, views: Math.round(x * (s.views ?? 0)) }));
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <span className="text-xs text-t3">Views</span>
          <b className="text-2xl">{Intl.NumberFormat("en-US", { notation: "compact" }).format(s.views ?? 0)}</b>
        </Card>
        <Card>
          <span className="text-xs text-t3">Engagement</span>
          <b className="text-2xl">{s.engagement}%</b>
        </Card>
        <Card>
          <span className="text-xs text-t3">Komentar</span>
          <b className="text-2xl">{s.commentCount}</b>
        </Card>
      </div>
      <Card>
        <SectionHead title="Views, first 7 days" />
        <div className="h-44" role="img" aria-label={`Views rose from 0 to ${s.views} in 7 days`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={curve} margin={{ left: 0, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="views-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0052FF" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#0052FF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="rgb(128 128 128 / 0.15)" />
              <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} width={44} tickFormatter={(v: number) => Intl.NumberFormat("en-US", { notation: "compact" }).format(v)} />
              <Tooltip contentStyle={{ background: "var(--s3)", border: 0, borderRadius: 12 }} />
              <Area dataKey="views" stroke="#0052FF" strokeWidth={2} fill="url(#views-fill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </>
  );
}
