"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { format, formatDistanceToNowStrict } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useState } from "react";
import { toast } from "sonner";
import { useShorts, useJobs } from "@/lib/api/hooks";
import { useMember, useMembers, useRemoveMember, useUpdateMember, useWorkspaces } from "@/lib/api/resources";
import { ROLES, type Member, type Role } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { C, STAGE_COLOR } from "@/lib/pipeline-meta";
import { useUi } from "@/lib/stores/ui-store";
import { Button, IconButton } from "@/components/ui/button";
import { Icon, PlatformLogos } from "@/components/ui/icon";
import { BackLink, Kpi, NotFound } from "@/components/ui/layout";
import { Avatar, Card, Chip, PageHead, Skeleton , StatusTag } from "@/components/ui/primitives";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { dueText, Cover } from "@/components/pipeline/pipeline";
import { Select } from "@/components/ui/select";
import { openOnClick } from "@/lib/row-nav";

const ROLE_COLOR: Record<Role, string> = { Owner: C.violet, Admin: C.blue, Editor: C.green, Reviewer: C.amber };
const TABS = ["Members", "Approvals", "Activity"] as const;
const ago = (iso: string) => (Date.now() - new Date(iso).getTime() < 60_000 ? "just now" : `${formatDistanceToNowStrict(new Date(iso))} ago`);
const first = (m: Pick<Member, "name">) => m.name.split(" ")[0];
const menu = "mi";

function TwoFactor({ v }: { v: Member["twoFactor"] }) {
  return v === "on" ? <Chip color={C.green}>On</Chip> : v === "pending" ? <Chip color={C.blue}>Invite pending</Chip> : <Chip color={C.amber}>Off</Chip>;
}

function RoleSelect({ m }: { m: Member }) {
  const upd = useUpdateMember();
  if (m.role === "Owner") return <Chip color={ROLE_COLOR.Owner}>Owner</Chip>;
  return (
    <Dropdown.Root>
      <Dropdown.Trigger aria-label={`Role of ${m.name}`} onClick={(e) => e.stopPropagation()} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue2">
        <StatusTag color={ROLE_COLOR[m.role]}>
          {m.role}
          <Icon name="chevronDown" size={11} className="opacity-70" />
        </StatusTag>
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content sideOffset={4} className="z-[80] dd">
          {ROLES.filter((r) => r !== "Owner").map((r) => (
            <Dropdown.Item key={r} className={menu} onSelect={() => upd.mutate({ id: m.id, role: r }, { onSuccess: () => toast.success(`${first(m)} is now ${r}.`), onError: (e) => toast.error(e.message) })}>
              <i className="size-2 rounded-full" style={{ background: ROLE_COLOR[r] }} />{r}
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

function MemberMenu({ m }: { m: Member }) {
  const router = useRouter();
  const rm = useRemoveMember();
  return (
    <Dropdown.Root>
      <Dropdown.Trigger asChild><IconButton icon="more" label={`Actions for ${m.name}`} tone="plain" small onClick={(e) => e.stopPropagation()} /></Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content align="end" sideOffset={4} className="z-[80] dd">
          <Dropdown.Item className={menu} onSelect={() => router.push(`/team/${m.id}`)}><Icon name="eye" size={16} />View profile</Dropdown.Item>
          {m.twoFactor === "pending" && <Dropdown.Item className={menu} onSelect={() => toast.success(`Invite sent again to ${m.email}. No email in mock mode.`)}><Icon name="send" size={16} />Resend invite</Dropdown.Item>}
          {m.role !== "Owner" && <Dropdown.Item className={cn(menu, "text-red")} onSelect={() => rm.mutate(m.id, { onSuccess: () => toast.success(`${first(m)} removed.`), onError: (e) => toast.error(e.message) })}><Icon name="trash" size={16} />Remove</Dropdown.Item>}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

const ACTIVITY: [string, string, string][] = [
  ["SL", "approved 3 shorts", "26 h ago"],
  ["DS", "asked for a revision on 3 hamster owner mistakes", "8 min ago"],
  ["AR", "started a video job for Corn snake", "2 h ago"],
  ["JK", "commented on Cat bed placement rules", "yesterday"],
];

export function Team() {
  const q = useMembers();
  const shorts = useShorts().data?.data ?? [];
  const openModal = useUi((u) => u.openModal);
  const router = useRouter();
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("Members"));
  const [query, setQuery] = useState("");
  const members = (q.data?.data ?? []).filter((m) => !query || (m.name + m.email).toLowerCase().includes(query.toLowerCase()));
  const all = q.data?.data ?? [];
  const approvals = shorts.filter((s) => s.stage === "Ready to post");
  const noTfa = all.filter((m) => m.twoFactor === "off");
  return (
    <>
      <PageHead title="Team" subtitle="People who can work in Bia Studio." actions={<Button variant="primary" icon="plus" onClick={() => openModal("invite")}>Invite people</Button>} />
      <Tabs label="Team" value={tab} onChange={(v) => void setTab(v)} items={[{ value: "Members", label: "Members", count: all.length }, { value: "Approvals", label: "Approvals", count: approvals.length }, { value: "Activity", label: "Activity" }]} />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          {q.isPending && <Skeleton className="h-64" />}
          {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
          {q.isSuccess && tab === "Members" && (
            <Card flush>
              <div className="flex items-center gap-2 p-4"><div className="flex-1"><h2 className="font-bold">Members</h2><span className="text-xs text-t3">{members.length} people</span></div>
                <label className="relative"><span className="sr-only">Search people</span><Icon name="search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-t3" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people" className="h-10 w-48 rounded-full bg-s2 pl-10 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue2" /></label></div>
              <div className="overflow-x-auto"><table className="w-full text-[13px]">
                <thead><tr className="text-left text-xs text-t3"><th className="px-4 py-2.5 font-medium">Name</th><th className="px-2 font-medium">Role</th><th className="px-2 font-medium max-lg:hidden">Workspaces</th><th className="px-2 font-medium max-md:hidden">Two-step sign-in</th><th className="px-2 font-medium max-lg:hidden">Last active</th><th className="w-10" /></tr></thead>
                <tbody>{members.map((m) => (
                  <tr key={m.id} onClick={() => router.push(`/team/${m.id}`)} className="cursor-pointer border-t border-white/5 hover:bg-s2/50">
                    <td className="px-4 py-3"><span className="flex items-center gap-2.5"><Avatar name={m.id} size={30} /><span className="flex flex-col"><b>{m.name}</b><span className="text-xs text-t3">{m.email}</span></span></span></td>
                    <td className="px-2"><RoleSelect m={m} /></td>
                    <td className="px-2 text-t2 max-lg:hidden">{m.workspaces.length} workspaces</td>
                    <td className="px-2 max-md:hidden"><TwoFactor v={m.twoFactor} /></td>
                    <td className="px-2 text-t2 max-lg:hidden">{ago(m.lastActive)}</td>
                    <td className="pr-3"><MemberMenu m={m} /></td>
                  </tr>))}</tbody></table></div>
              {members.length === 0 && <EmptyState icon="users" title="No one matches" hint="Try a different name or email." />}
            </Card>
          )}
          {q.isSuccess && tab === "Approvals" && (approvals.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {approvals.map((s) => (
                <Card key={s.id}>
                  <Cover s={s} height={180} />
                  <b className="text-[13px]">{s.title}</b>
                  <div className="flex items-center gap-2 text-xs text-t3"><Avatar name={s.owners[0] ?? "AR"} size={20} />{s.notes}</div>
                  <div className="flex items-center"><PlatformLogos platforms={s.platforms} /><span className="flex-1" /><span className="text-xs text-t3">{dueText(s)}</span></div>
                  <div className="flex gap-2"><Button size="sm" variant="primary" icon="check" onClick={() => router.push(`/composer?short=${s.id}`)}>Approve</Button><Button size="sm" icon="script" onClick={() => router.push(`/shorts/${s.id}`)}>Ask for changes</Button></div>
                </Card>
              ))}
            </div>
          ) : <Card><EmptyState icon="check" title="No approvals waiting" hint="Shorts that are ready to post show up here." /></Card>)}
          {q.isSuccess && tab === "Activity" && (
            <Card>{ACTIVITY.map(([a, t, w]) => <div key={t} className="flex items-center gap-3 text-[13px]"><Avatar name={a} size={26} /><span className="flex-1"><b>{all.find((m) => m.id === a)?.name.split(" ")[0] ?? a}</b> {t}</span><span className="text-xs text-t3">{w}</span></div>)}</Card>
          )}
          {noTfa.length > 0 && (
            <div role="status" className="flex items-center gap-3 rounded-2xl bg-amber/10 px-4 py-3 text-[13px]"><Icon name="shield" size={18} className="text-amber" /><span className="flex-1">{noTfa.map(first).join(", ")} hasn&apos;t turned on two-step sign-in.</span><Button size="sm" icon="send" onClick={() => toast.success("Reminder sent. No email in mock mode.")}>Send reminder</Button></div>
          )}
        </div>
        <div className="flex flex-col gap-4">
          <Card>
            <h2 className="text-[15px] font-bold">What each role can do</h2>
            <table className="w-full text-[13px]"><thead><tr className="text-xs text-t3"><th className="py-2 text-left font-medium" />{["Admin", "Editor", "Reviewer"].map((r) => <th key={r} className="font-medium">{r}</th>)}</tr></thead>
              <tbody>{([["Create shorts", 1, 1, 0], ["Approve posts", 1, 0, 1], ["Publish", 1, 0, 0], ["Spend budget", 1, 0, 0], ["See analytics", 1, 1, 1]] as [string, ...number[]][]).map(([t, ...v]) => (
                <tr key={t} className="border-t border-white/5"><td className="py-2">{t}</td>{v.map((x, i) => <td key={i} className="text-center">{x ? <Icon name="check" size={15} className="inline text-green" /> : <span className="text-t3">–</span>}</td>)}</tr>))}</tbody></table>
          </Card>
        </div>
      </div>
    </>
  );
}

export function MemberDetail({ id }: { id: string }) {
  const q = useMember(id);
  const shorts = useShorts().data?.data ?? [];
  const jobs = useJobs().data?.data ?? [];
  const upd = useUpdateMember();
  const rm = useRemoveMember();
  const router = useRouter();
  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <NotFound what="Person" backHref="/team" backLabel="Team" />;
  const m = q.data;
  const mine = shorts.filter((s) => s.owners.includes(m.id));
  return (
    <>
      <BackLink href="/team">Team</BackLink>
      <Card className="flex-row flex-wrap items-center gap-4">
        <Avatar name={m.id} size={64} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-2xl font-bold">{m.name}</h1>
          <span className="text-[13px] text-t3">{m.email} · {ago(m.lastActive)}</span>
          <div className="flex gap-1.5"><Chip color={ROLE_COLOR[m.role]}>{m.role}</Chip>{m.twoFactor === "on" ? <Chip color={C.green}>Two-step on</Chip> : m.twoFactor === "pending" ? <Chip color={C.blue}>Invite pending</Chip> : <Chip color={C.amber}>Two-step off</Chip>}</div>
        </div>
        {m.role !== "Owner" && (<>
          {m.twoFactor === "pending" && <Button size="sm" icon="send" onClick={() => toast.success("Invite sent again. No email in mock mode.")}>Resend invite</Button>}
          <Button size="sm" icon="trash" className="text-red" onClick={() => rm.mutate(m.id, { onSuccess: () => { toast.success("Removed."); router.push("/team"); } })}>Remove</Button>
        </>)}
      </Card>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon="film" label="Shorts owned" value={String(mine.length)} />
        <Kpi icon="jobs" label="Jobs" value={String(jobs.filter((j) => mine.some((s) => s.id === j.shortId)).length)} />
        <Kpi icon="check" label="Approved this month" value={String(m.id === "SL" ? 9 : m.id === "AR" ? 14 : 3)} />
        <Kpi icon="message" label="Comments" value={String(m.id === "DS" ? 21 : 6)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card flush>
          <h2 className="p-4 font-bold">Shorts they own</h2>
          {mine.length ? <table className="w-full text-[13px]"><tbody>{mine.map((s) => (
            <tr key={s.id} onClick={openOnClick(() => router.push(`/shorts/${s.id}`))} className="cursor-pointer border-t border-white/5 hover:bg-s2/50"><td className="px-4 py-2.5"><Link href={`/shorts/${s.id}`} className="font-medium hover:underline">{s.title}</Link></td><td className="px-2"><span className="inline-flex items-center gap-1.5 text-xs text-t2"><i className="size-2 rounded-full" style={{ background: STAGE_COLOR[s.stage] }} />{s.stage}</span></td><td className="px-4 text-t3 max-md:hidden">{dueText(s)}</td></tr>))}</tbody></table> : <span className="px-4 pb-4 text-[13px] text-t3">No shorts yet.</span>}
        </Card>
        <Card>
          <h2 className="text-[15px] font-bold">Access</h2>
          {m.role === "Owner" ? <span className="text-[13px] text-t2">Owners have full access.</span> : (
            <div className="flex flex-col gap-1.5"><label htmlFor="m-role" className="text-xs font-medium text-t3">Role</label>
              <Select id="m-role" variant="field" label="Role" value={m.role} onChange={(v) => upd.mutate({ id: m.id, role: v }, { onSuccess: () => toast.success("Role updated.") })} options={ROLES.filter((r) => r !== "Owner")} /></div>
          )}
          <div className="flex flex-col gap-1.5"><span className="text-xs font-medium text-t3">Workspaces</span><span className="text-[13px]">{m.workspaces.join(", ")}</span></div>
          <span className="text-xs text-t3">Joined {format(new Date(m.lastActive), "MMM d, yyyy")}</span>
        </Card>
      </div>
    </>
  );
}
