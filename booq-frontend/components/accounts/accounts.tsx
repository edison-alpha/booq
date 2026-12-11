"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAccount, useAccounts, useConnectAccount, useDisconnectAccount, usePosts, useReconnectAccount } from "@/lib/api/hooks";
import { ApiError } from "@/lib/api/error";
import { PLATFORMS, type Account, type Platform } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { PlatformLogos } from "@/components/ui/icon";
import { BackLink, KV, NotFound, SectionHead } from "@/components/ui/layout";
import { Modal } from "@/components/ui/overlay";
import { Card, Chip, PageHead, Skeleton, StatusPill } from "@/components/ui/primitives";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { PostRow } from "@/components/calendar/calendar";
import { usePostAction } from "@/lib/api/hooks";
import { relative } from "@/components/jobs/job-meta";

const STATUS = {
  Connected: { label: "Terhubung", tone: "green" },
  Limited: { label: "Terbatas", tone: "amber" },
  Expired: { label: "Sign-in kedaluwarsa", tone: "red" },
  Connecting: { label: "Menghubungkan", tone: "blue" },
} as const;

const compact = (n: number) => Intl.NumberFormat("en-US", { notation: "compact" }).format(n);
const field = "h-10 rounded-xl border border-transparent bg-s2 px-3 text-sm outline-none focus:border-blue2";

export function AccountsView() {
  const q = useAccounts();
  const reconnect = useReconnectAccount();
  const [open, setOpen] = useState(false);

  return (
    <>
      <PageHead
        title="Accounts"
        subtitle="Social accounts used for posting. An expired sign-in holds every scheduled post on that account."
        actions={
          <Button variant="primary" icon="plus" onClick={() => setOpen(true)}>
            Connect account
          </Button>
        }
      />
      {q.isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <EmptyState icon="link" title="No accounts connected" hint="Connect at least one account so shorts can be scheduled." action={<Button variant="primary" onClick={() => setOpen(true)}>Connect account</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {q.data.data.map((a) => (
            <AccountCard key={a.id} account={a} onReconnect={() => reconnect.mutate(a.id, { onSuccess: () => toast.success(`${a.platform} terhubung lagi.`), onError: (e) => toast.error(e.message) })} />
          ))}
        </div>
      )}
      <ConnectDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function AccountCard({ account: a, onReconnect }: { account: Account; onReconnect: () => void }) {
  const s = STATUS[a.status];
  return (
    <Card className="gap-3">
      <div className="flex items-center gap-3">
        <PlatformLogos platforms={[a.platform]} size={32} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Link href={`/accounts/${a.id}`} className="truncate rounded font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue2">
            {a.handle}
          </Link>
          <span className="text-xs text-t3">{a.platform}</span>
        </div>
        <StatusPill tone={s.tone}>{s.label}</StatusPill>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Metric label="Pengikut" value={compact(a.followers)} sub={a.followersDelta} />
        <Metric label="Views 30h" value={compact(a.views30d)} />
        <Metric label="Engagement" value={`${a.engagement}%`} />
      </div>
      <div className="flex items-center gap-2">
        <span className="flex-1 text-xs text-t3">Sinkron {relative(a.lastSync)}</span>
        {a.status === "Expired" && (
          <Button size="sm" variant="primary" icon="refresh" onClick={onReconnect}>
            Sign in ulang
          </Button>
        )}
        <Link href={`/accounts/${a.id}`}>
          <Button size="sm">Detail</Button>
        </Link>
      </div>
    </Card>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-s2 p-2">
      <b className="block text-base">{value}</b>
      <span className="text-[11px] text-t3">{label}</span>
      {sub && <span className="block text-[11px] text-green">{sub}</span>}
    </div>
  );
}

function ConnectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const connect = useConnectAccount();
  const [platform, setPlatform] = useState<Platform>("TikTok");
  const [handle, setHandle] = useState("");
  const submit = () =>
    connect.mutate(
      { platform, handle },
      {
        onSuccess: () => {
          toast.success(`${platform} terhubung (simulasi OAuth).`);
          setHandle("");
          onClose();
        },
        onError: (e) => toast.error(e.message),
      },
    );
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Connect account"
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={connect.isPending || !handle.trim()}>
            {connect.isPending ? "Connecting..." : "Continue to platform"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Platform">
          {PLATFORMS.map((p) => (
            <button
              key={p}
              role="radio"
              aria-checked={platform === p}
              onClick={() => setPlatform(p)}
              className={cn("flex flex-col items-center gap-1.5 rounded-xl p-3 text-[13px] transition", platform === p ? "bg-blue text-white" : "bg-s2 hover:bg-s3")}
            >
              <PlatformLogos platforms={[p]} size={24} />
              {p}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] text-t2">
          Account handle
          <input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@namaakun" className={field} />
        </label>
        <p className="text-xs text-t3">In the real version this opens the permission page for {platform}. For now the account is only added to sample data.</p>
      </div>
    </Modal>
  );
}

export function AccountDetailView({ id }: { id: string }) {
  const q = useAccount(id);
  const posts = usePosts();
  const reconnect = useReconnectAccount();
  const disconnect = useDisconnectAccount();
  const action = usePostAction();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);

  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.error instanceof ApiError && q.error.status === 404) return <NotFound what="Akun" backHref="/accounts" backLabel="Accounts" />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;

  const a = q.data;
  const s = STATUS[a.status];
  const mine = (posts.data?.data ?? []).filter((p) => p.platform === a.platform).sort((x, y) => y.scheduledAt.localeCompare(x.scheduledAt));
  const curve = Array.from({ length: 30 }, (_, i) => ({ day: i + 1, followers: Math.round(a.followers * (0.94 + (i / 29) * 0.06) + Math.sin(i) * a.followers * 0.002) }));

  return (
    <>
      <BackLink href="/accounts">Accounts</BackLink>
      <div className="flex flex-wrap items-center gap-2">
        <Chip>{a.id}</Chip>
        <StatusPill tone={s.tone}>{s.label}</StatusPill>
      </div>
      <PageHead
        title={a.handle}
        subtitle={`${a.platform} · sinkron ${relative(a.lastSync)}`}
        actions={
          <>
            {a.status === "Expired" && (
              <Button variant="primary" icon="refresh" onClick={() => reconnect.mutate(a.id, { onSuccess: () => toast.success("Reconnected."), onError: (e) => toast.error(e.message) })}>
                Sign in ulang
              </Button>
            )}
            <Button variant="danger" icon="trash" onClick={() => setConfirm(true)}>
              Disconnect
            </Button>
          </>
        }
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <span className="text-xs text-t3">Pengikut</span>
          <b className="text-2xl">{compact(a.followers)}</b>
          <span className="text-xs text-green">{a.followersDelta} this week</span>
        </Card>
        <Card>
          <span className="text-xs text-t3">Views 30 hari</span>
          <b className="text-2xl">{compact(a.views30d)}</b>
        </Card>
        <Card>
          <span className="text-xs text-t3">Engagement</span>
          <b className="text-2xl">{a.engagement}%</b>
        </Card>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-4">
          <Card>
            <SectionHead title="Followers, 30 days" />
            <div className="h-48" role="img" aria-label={`Pengikut ${a.handle} naik dalam 30 hari terakhir`}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={curve}>
                  <defs>
                    <linearGradient id="fol" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0052FF" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="#0052FF" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="rgb(128 128 128 / 0.15)" />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} width={44} domain={["dataMin", "dataMax"]} tickFormatter={compact} />
                  <Tooltip contentStyle={{ background: "var(--s3)", border: 0, borderRadius: 12 }} />
                  <Area dataKey="followers" stroke="#0052FF" strokeWidth={2} fill="url(#fol)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card>
            <SectionHead title="Posts on this account" subtitle={`${mine.length} post`} />
            {mine.length === 0 ? (
              <span className="text-[13px] text-t3">No posts yet.</span>
            ) : (
              <ul className="flex flex-col gap-2">
                {mine.slice(0, 8).map((p) => (
                  <PostRow key={p.id} post={p} onAction={(act) => action.mutate({ id: p.id, action: act }, { onError: (e) => toast.error(e.message) })} />
                ))}
              </ul>
            )}
          </Card>
        </div>
        <Card>
          <SectionHead title="Detail" />
          <KV label="Platform">
            <PlatformLogos platforms={[a.platform]} /> {a.platform}
          </KV>
          <KV label="Status">{s.label}</KV>
          <KV label="Access">Post, read insights, reply to comments</KV>
          <KV label="Last sync">{relative(a.lastSync)}</KV>
        </Card>
      </div>
      <Modal
        open={confirm}
        onOpenChange={setConfirm}
        title={`Disconnect ${a.handle}?`}
        footer={
          <>
            <Button variant="quiet" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() =>
                disconnect.mutate(a.id, {
                  onSuccess: () => {
                    toast.success("Account disconnected.");
                    router.push("/accounts");
                  },
                  onError: (e) => toast.error(e.message),
                })
              }
            >
              Disconnect account
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-t2">Scheduled posts on this account will not publish. Published post history is kept.</p>
      </Modal>
    </>
  );
}
