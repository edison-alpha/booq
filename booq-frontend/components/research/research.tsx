"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useAddChannel, useChannel, useChannels, useDeleteChannel, useRefreshChannel } from "@/lib/api/resources";
import { ApiError } from "@/lib/api/error";
import { PLATFORMS, type Channel, type Platform } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { PlatformLogos } from "@/components/ui/icon";
import { BackLink, KV, NotFound, SectionHead } from "@/components/ui/layout";
import { Poster } from "@/components/ui/media";
import { Modal } from "@/components/ui/overlay";
import { Card, PageHead, ProgressBar, Skeleton, StatusPill } from "@/components/ui/primitives";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { relative } from "@/components/jobs/job-meta";

const STATUS = {
  Queued: { label: "Queued", tone: "gray" },
  Researching: { label: "Researching", tone: "blue" },
  Analyzed: { label: "Sudah dianalisis", tone: "green" },
  "New posts": { label: "Ada post baru", tone: "amber" },
  Private: { label: "Akun privat", tone: "red" },
} as const;

const field = "h-10 rounded-xl border border-transparent bg-s2 px-3 text-sm outline-none focus:border-blue2";

export function ResearchView() {
  const q = useChannels();
  const refresh = useRefreshChannel();
  const [open, setOpen] = useState(false);

  return (
    <>
      <PageHead
        title="Channel Research"
        subtitle="Study other channels: format, posting rhythm and the hook patterns that work."
        actions={
          <Button variant="primary" icon="plus" onClick={() => setOpen(true)}>
            Add channel
          </Button>
        }
      />
      {q.isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <EmptyState icon="radar" title="No channels yet" hint="Add a competitor or inspiration channel to analyze." action={<Button variant="primary" onClick={() => setOpen(true)}>Add channel</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {q.data.data.map((c) => (
            <ChannelCard key={c.id} c={c} onRefresh={() => refresh.mutate(c.id, { onSuccess: () => toast.success("Riset diperbarui."), onError: (e) => toast.error(e.message) })} />
          ))}
        </div>
      )}
      <AddDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function ChannelCard({ c, onRefresh }: { c: Channel; onRefresh: () => void }) {
  const s = STATUS[c.status];
  return (
    <Card className="gap-3">
      <div className="flex items-center gap-3">
        <Poster seed={c.handle} width={44} height={44} radius={12} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Link href={`/research/${c.id}`} className="truncate rounded font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue2">
            {c.handle}
          </Link>
          <span className="flex items-center gap-1.5 text-xs text-t3">
            <PlatformLogos platforms={[c.platform]} size={12} />
            {c.niche}
          </span>
        </div>
        <StatusPill tone={s.tone}>{s.label}</StatusPill>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center text-[13px]">
        <div className="rounded-xl bg-s2 p-2"><b className="block">{c.followers}</b><span className="text-[11px] text-t3">Pengikut</span></div>
        <div className="rounded-xl bg-s2 p-2"><b className="block">{c.avgViews}</b><span className="text-[11px] text-t3">Rata-rata views</span></div>
        <div className="rounded-xl bg-s2 p-2"><b className="block">{c.cadence}</b><span className="text-[11px] text-t3">Ritme</span></div>
      </div>
      {c.status === "Researching" && <ProgressBar value={c.progress} />}
      <div className="flex items-center gap-2">
        <span className="flex-1 truncate text-xs text-t3">{c.format ? `Format: ${c.format}` : "Format unknown"}</span>
        {c.status !== "Private" && c.status !== "Analyzed" && (
          <Button size="sm" icon="refresh" onClick={onRefresh}>
            {c.status === "New posts" ? "Perbarui" : "Mulai riset"}
          </Button>
        )}
        <Link href={`/research/${c.id}`}>
          <Button size="sm">Laporan</Button>
        </Link>
      </div>
    </Card>
  );
}

function AddDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const add = useAddChannel();
  const [handle, setHandle] = useState("");
  const [platform, setPlatform] = useState<Platform>("TikTok");
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Add channel"
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Batal</Button>
          <Button
            variant="primary"
            disabled={!handle.trim() || add.isPending}
            onClick={() => add.mutate({ handle, platform }, { onSuccess: () => { toast.success("Channel ditambahkan ke antrean riset."); setHandle(""); onClose(); }, onError: (e) => toast.error(e.message) })}
          >
            Tambah
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Platform">
          {PLATFORMS.map((p) => (
            <button key={p} role="radio" aria-checked={platform === p} onClick={() => setPlatform(p)} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px]", platform === p ? "bg-blue text-white" : "bg-s2 hover:bg-s3")}>
              <PlatformLogos platforms={[p]} size={14} />
              {p}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] text-t2">
          Channel handle or URL
          <input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@namachannel" className={field} />
        </label>
      </div>
    </Modal>
  );
}

export function ChannelReportView({ id }: { id: string }) {
  const q = useChannel(id);
  const refresh = useRefreshChannel();
  const del = useDeleteChannel();
  const router = useRouter();

  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.error instanceof ApiError && q.error.status === 404) return <NotFound what="Channel" backHref="/research" backLabel="Research" />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  const c = q.data;
  const s = STATUS[c.status];

  return (
    <>
      <BackLink href="/research">Research</BackLink>
      <div className="flex items-center gap-2">
        <PlatformLogos platforms={[c.platform]} />
        <StatusPill tone={s.tone}>{s.label}</StatusPill>
      </div>
      <PageHead
        title={c.handle}
        subtitle={`${c.niche} · ${c.analyzedAt ? `analyzed ${relative(c.analyzedAt)}` : "not analyzed yet"}`}
        actions={
          <>
            <Button icon="refresh" disabled={c.status === "Private" || refresh.isPending} onClick={() => refresh.mutate(c.id, { onSuccess: () => toast.success("Riset diperbarui."), onError: (e) => toast.error(e.message) })}>
              Perbarui riset
            </Button>
            <Button variant="danger" icon="trash" onClick={() => del.mutate(c.id, { onSuccess: () => { toast.success("Channel dihapus."); router.push("/research"); } })}>
              Hapus
            </Button>
          </>
        }
      />
      {c.status === "Private" ? (
        <EmptyState icon="lock" title="This account is private" hint="Research can only read public accounts." />
      ) : c.status !== "Analyzed" && c.status !== "New posts" ? (
        <EmptyState icon="radar" title="Report not ready" hint="Start research from the Research page. The report appears once posts are read." />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col gap-4">
            <Card>
              <SectionHead title="Post teratas" />
              <ul className="flex flex-col gap-2.5">
                {c.topPosts.map((p) => (
                  <li key={p.title} className="flex items-start gap-3 rounded-xl bg-s2 p-3">
                    <Poster seed={p.title} width={40} height={52} radius={8} />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <b className="text-[13px]">{p.title}</b>
                      <span className="text-xs text-t3">Hook: {p.hook}</span>
                    </div>
                    <b className="text-[13px]">{p.views}</b>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <SectionHead title="Ideas for booq" subtitle="Derived from this channel's patterns" />
              <ul className="flex flex-col gap-2">
                {c.ideas.map((i) => (
                  <li key={i} className="flex items-center gap-2 text-[13px]">
                    <span className="flex-1">{i}</span>
                    <Link href="/">
                      <Button size="sm" variant="quiet" icon="bot">Minta agent</Button>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <div className="flex flex-col gap-4">
            <Card>
              <SectionHead title="Ringkasan" />
              <KV label="Pengikut">{c.followers}</KV>
              <KV label="Rata-rata">{c.avgViews}</KV>
              <KV label="Ritme">{c.cadence}</KV>
              <KV label="Format">{c.format}</KV>
            </Card>
            <Card>
              <SectionHead title="Patterns we see" />
              {c.patterns.map((p) => (
                <div key={p.label} className="flex flex-col gap-1.5">
                  <div className="flex text-[13px]"><span className="flex-1">{p.label}</span><b>{p.pct}%</b></div>
                  <ProgressBar value={p.pct / 100} />
                </div>
              ))}
            </Card>
            <Card>
              <SectionHead title="Jam posting terbaik" />
              <div className="flex flex-wrap gap-1.5">
                {c.bestTimes.map((t) => (
                  <StatusPill key={t} tone="blue">{t}</StatusPill>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
