"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAccounts, useShorts } from "@/lib/api/hooks";
import { useMembers, useWorkspace, useWorkspaces } from "@/lib/api/resources";
import type { Workspace } from "@/lib/api/types";
import { C, STAGE_COLOR } from "@/lib/pipeline-meta";
import { useUi } from "@/lib/stores/ui-store";
import { Button } from "@/components/button/button";
import { Logo } from "@/components/icon/logo";
import { BackLink } from "@/components/layout/back-link";
import { Kpi } from "@/components/card/kpi-card";
import { NotFound } from "@/components/not-found/not-found";
import { Avatar } from "@/components/avatar/avatar";
import { Card } from "@/components/card/card";
import { Chip } from "@/components/badge/chip";
import { PageHead } from "@/components/layout/page-head";
import { ProgressBar } from "@/components/progress/progress-bar";
import { Skeleton } from "@/components/loading/skeleton";
import { ErrorState } from "@/components/empty/error-state";
import { dueText } from "@/modules/Pipeline/utils/helpers";
import { cover, usd } from "@/modules/Workspaces/utils/helpers";
import { ABOUT } from "@/modules/Workspaces/utils/constant";

export function Workspaces() {
  const q = useWorkspaces();
  const members = useMembers().data?.data ?? [];
  const accounts = useAccounts().data?.data ?? [];
  const openModal = useUi((u) => u.openModal);
  const { workspace, setWorkspace } = useUi();
  const list = q.data?.data ?? [];
  return (
    <>
      <PageHead
        title="Workspaces"
        subtitle="Each workspace keeps its own accounts, team, calendar and budget."
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => openModal("newworkspace")}
          >
            New workspace
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon="building"
          label="Workspaces"
          value={String(list.length)}
        />
        <Kpi
          icon="users"
          label="People"
          value={String(members.length)}
        />
        <Kpi
          icon="plug"
          label="Accounts connected"
          value={String(accounts.length)}
        />
        <Kpi
          icon="zap"
          label="Spent this month"
          value={usd(list.reduce((n, w) => n + w.spentMonthUsd, 0))}
        />
      </div>
      {q.isPending && <Skeleton className="h-64" />}
      {q.isError && (
        <ErrorState
          message={q.error.message}
          onRetry={() => q.refetch()}
        />
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((w) => (
          <Card
            key={w.id}
            className={workspace === w.name ? "ring-1 ring-blue" : undefined}
          >
            <Link
              href={`/workspaces/${w.id}`}
              aria-label={`Open ${w.name}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/media/${cover(w.name)}.jpg`}
                alt=""
                className="h-[120px] w-full rounded-[10px] object-cover"
              />
            </Link>
            <div className="flex items-center gap-2">
              <Link
                href={`/workspaces/${w.id}`}
                className="flex-1 font-bold hover:underline"
              >
                {w.name}
              </Link>
              {workspace === w.name ? (
                <Chip color={C.blue}>Open now</Chip>
              ) : (
                <Chip>{w.id === "W-1" ? "Owner" : "Admin"}</Chip>
              )}
            </div>
            <span className="text-xs text-t3">{ABOUT[w.name] ?? "No description yet."}</span>
            <div className="flex gap-3 text-xs text-t3">
              <span>{w.accounts} accounts</span>
              <span>{w.shorts} shorts</span>
              <span>{usd(w.spentMonthUsd)} spent</span>
            </div>
            <div className="flex items-center">
              <span className="inline-flex -space-x-1.5">
                {members.slice(0, Math.min(w.members, 4)).map((m) => (
                  <span
                    key={m.id}
                    className="rounded-full ring-2 ring-s1"
                  >
                    <Avatar
                      name={m.id}
                      size={22}
                    />
                  </span>
                ))}
              </span>
              <span className="flex-1" />
              {workspace !== w.name && (
                <Button
                  size="sm"
                  icon="repeat"
                  onClick={() => {
                    setWorkspace(w.name);
                    toast.success(`Switched to ${w.name}.`);
                  }}
                >
                  Switch
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

export function WorkspaceDetail({ id }: { id: string }) {
  const q = useWorkspace(id);
  const shorts = useShorts().data?.data ?? [];
  const accounts = useAccounts().data?.data ?? [];
  const members = useMembers().data?.data ?? [];
  const { workspace, setWorkspace } = useUi();
  const router = useRouter();
  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError)
    return (
      <NotFound
        what="Workspace"
        backHref="/workspaces"
        backLabel="Workspaces"
      />
    );
  const w: Workspace = q.data;
  const isCurrent = workspace === w.name;
  const sh = isCurrent ? shorts : shorts.slice(0, w.shorts);
  const acc = isCurrent ? accounts : accounts.slice(0, w.accounts);
  const people = members.filter((m) => m.workspaces.includes(w.name));
  return (
    <>
      <BackLink href="/workspaces">Workspaces</BackLink>
      <PageHead
        title={w.name}
        subtitle={`${ABOUT[w.name] ?? ""} · Indonesian · WIB`}
        actions={
          isCurrent ? (
            <Chip color={C.blue}>Open now</Chip>
          ) : (
            <Button
              variant="primary"
              icon="repeat"
              onClick={() => {
                setWorkspace(w.name);
                toast.success(`Switched to ${w.name}.`);
              }}
            >
              Switch to it
            </Button>
          )
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon="eye"
          label="Views this month"
          value={w.name === "Bia Studio" ? "1.2M" : w.name === "Bay Kitchen" ? "184K" : "9.4K"}
          delta="+12%"
        />
        <Kpi
          icon="film"
          label="Shorts"
          value={String(w.shorts)}
        />
        <Kpi
          icon="plug"
          label="Accounts"
          value={String(w.accounts)}
        />
        <Kpi
          icon="zap"
          label="Budget used"
          value={`${usd(w.spentMonthUsd)} / ${usd(w.monthlyBudgetUsd)}`}
        />
      </div>
      <Card>
        <div className="flex text-[13px]">
          <span className="flex-1 text-t2">Monthly budget</span>
          <b>{Math.round((w.spentMonthUsd / w.monthlyBudgetUsd) * 100)}%</b>
        </div>
        <ProgressBar
          value={w.spentMonthUsd / w.monthlyBudgetUsd}
          color={w.spentMonthUsd / w.monthlyBudgetUsd > 0.85 ? C.amber : C.blue}
        />
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-[15px] font-bold">Accounts</h2>
          {acc.length ? (
            acc.map((a) => (
              <Link
                key={a.id}
                href={`/accounts/${a.id}`}
                className="flex items-center gap-3 text-[13px] hover:underline"
              >
                <Logo
                  name={a.platform}
                  size={22}
                />
                <span className="flex-1">{a.handle}</span>
                <Chip
                  color={
                    a.status === "Connected" ? C.green : a.status === "Expired" ? C.red : C.amber
                  }
                >
                  {a.status}
                </Chip>
              </Link>
            ))
          ) : (
            <span className="text-[13px] text-t3">No accounts yet.</span>
          )}
        </Card>
        <Card>
          <h2 className="text-[15px] font-bold">People</h2>
          {people.map((m) => (
            <Link
              key={m.id}
              href={`/team/${m.id}`}
              className="flex items-center gap-3 text-[13px] hover:underline"
            >
              <Avatar
                name={m.id}
                size={28}
              />
              <span className="flex-1">{m.name}</span>
              <span className="text-xs text-t3">{m.role}</span>
            </Link>
          ))}
        </Card>
      </div>
      <Card flush>
        <div className="flex items-center gap-2 p-4">
          <h2 className="flex-1 font-bold">Shorts in this workspace</h2>
          <span className="text-xs text-t3">{sh.length} total</span>
        </div>
        <table className="w-full text-[13px]">
          <tbody>
            {sh.map((s) => (
              <tr
                key={s.id}
                onClick={() => router.push(`/shorts/${s.id}`)}
                className="cursor-pointer border-t border-white/5 hover:bg-s2/50"
              >
                <td className="px-4 py-2.5 font-medium">{s.title}</td>
                <td className="px-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-t2">
                    <i
                      className="size-2 rounded-full"
                      style={{ background: STAGE_COLOR[s.stage] }}
                    />
                    {s.stage}
                  </span>
                </td>
                <td className="px-4 text-t3 max-md:hidden">{dueText(s)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
