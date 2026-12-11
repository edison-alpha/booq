"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useState } from "react";
import { toast } from "sonner";
import { useAccounts } from "@/lib/api/hooks";
import { useIntegrations, useUpdateIntegration } from "@/lib/api/resources";
import { PLATFORMS, type Integration } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { C } from "@/lib/pipeline-meta";
import { useUi } from "@/lib/stores/ui-store";
import { Button, IconButton } from "@/components/ui/button";
import { Icon, Logo } from "@/components/ui/icon";
import { BackLink, NotFound } from "@/components/ui/layout";
import { Segmented, Toggle } from "@/components/ui/overlay";
import { Card, Chip, PageHead, Skeleton } from "@/components/ui/primitives";
import { ErrorState } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { Select } from "@/components/ui/select";

const LOGO: Record<string, string> = { claude: "Claude", elevenlabs: "ElevenLabs", openai: "OpenAI", gemini: "Gemini", googledrive: "GoogleDrive", notion: "Notion", slack: "Slack", zapier: "Zapier", canva: "Canva", mcp: "MCP", googlecalendar: "GoogleCalendar" };
const GROUPS = ["Social accounts", "AI models", "Storage and workflow"] as const;
const TABS = ["All", "Connected", "Not connected"] as const;
const PANEL_TABS = ["Permissions", "Settings", "Logs"] as const;

type Item = { id: string; name: string; group: (typeof GROUPS)[number]; description: string; on: boolean; social?: boolean; accountId?: string; note?: string };

function useItems(): { items: Item[]; pending: boolean; error: Error | null } {
  const ints = useIntegrations();
  const accs = useAccounts();
  const social: Item[] = PLATFORMS.map((p) => {
    const a = accs.data?.data.find((x) => x.platform === p);
    return { id: p, name: p, group: "Social accounts", description: a ? a.handle : "Not connected", on: !!a && a.status !== "Expired", social: true, accountId: a?.id };
  });
  const rest: Item[] = (ints.data?.data ?? []).map((i: Integration) => ({ id: i.id, name: i.name, group: i.group, description: i.description, on: i.enabled, note: i.note }));
  return { items: [...social, ...rest], pending: ints.isPending || accs.isPending, error: (ints.error ?? accs.error) as Error | null };
}

export function Integrations() {
  const { items, pending, error } = useItems();
  const openModal = useUi((u) => u.openModal);
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("All"));
  const [selId, setSel] = useQueryState("open", parseAsString);
  const [query, setQuery] = useState("");
  const list = items.filter((x) => !query || x.name.toLowerCase().includes(query.toLowerCase()));
  const sel = items.find((x) => x.id === selId);
  return (
    <>
      <PageHead title="Integrations" subtitle="Connect the tools booq and the agent can use. Nothing here touches a real account in mock mode." actions={<Button variant="primary" icon="plus" onClick={() => openModal("mcp")}>Add custom MCP</Button>} />
      <div className="flex flex-wrap items-center gap-2">
        <Tabs label="Filter" value={tab} onChange={(v) => void setTab(v)} items={TABS.map((t) => ({ value: t, label: t }))} />
        <span className="flex-1" />
        <label className="relative"><span className="sr-only">Search integrations</span><Icon name="search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-t3" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search integrations" className="h-10 w-56 rounded-full bg-s1 pl-10 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue2" /></label>
      </div>
      {pending && <Skeleton className="h-64" />}
      {error && <ErrorState message={error.message} onRetry={() => location.reload()} />}
      {!pending && !error && (
        <div className={cn("grid gap-4", sel && "xl:grid-cols-[1fr_360px]")}>
          <div className="flex min-w-0 flex-col gap-5">
            {GROUPS.map((g) => {
              const l = list.filter((x) => x.group === g && (tab === "All" || (tab === "Connected" ? x.on : !x.on)));
              if (!l.length) return null;
              return (
                <section key={g} aria-label={g} className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-2"><b>{g}</b><span className="text-[13px] text-t3">{l.filter((x) => x.on).length} of {l.length} on</span></div>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
                    {l.map((x) => (
                      <button key={x.id} aria-pressed={selId === x.id} onClick={() => void setSel(selId === x.id ? null : x.id)} className={cn("flex flex-col items-start gap-2.5 rounded-card bg-s1 p-4 text-left transition hover:bg-s2", selId === x.id && "ring-1 ring-blue")}>
                        <span className="flex w-full items-center"><Logo name={LOGO[x.id] ?? x.id} size={32} /><span className="flex-1" />{x.on ? <Chip color={C.green}>Connected</Chip> : <Chip>Off</Chip>}</span>
                        <b className="text-[13px]">{x.name}</b>
                        <span className="w-full truncate text-xs text-t3">{x.description}</span>
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
            {list.length === 0 && <Card className="items-center py-10 text-[13px] text-t2">No integration matches &ldquo;{query}&rdquo;.</Card>}
          </div>
          {sel && <Panel x={sel} onClose={() => void setSel(null)} />}
        </div>
      )}
    </>
  );
}

function Panel({ x, onClose, detailLink = true }: { x: Item; onClose?: () => void; detailLink?: boolean }) {
  const router = useRouter();
  const upd = useUpdateIntegration();
  const openModal = useUi((u) => u.openModal);
  const [tab, setTab] = useState<(typeof PANEL_TABS)[number]>("Permissions");
  const [perm, setPerm] = useState(true);
  const toggle = () => upd.mutate({ id: x.id, enabled: !x.on }, { onSuccess: () => toast.success(`${x.name} ${x.on ? "disconnected" : "connected"}.`) });
  const perms = x.social ? ["Read posts and stats", "Publish posts you approve", "Read and reply to comments"] : x.group === "AI models" ? ["Write scripts and captions", "Use your brand voice", "Spend up to your daily budget"] : ["Read files you pick", "Create events and pages"];
  return (
    <Card className="h-fit">
      <div className="flex items-center gap-3">
        <Logo name={LOGO[x.id] ?? x.id} size={36} />
        <div className="flex min-w-0 flex-1 flex-col"><b>{x.name}</b><span className="text-xs text-t3">{x.group}</span></div>
        {onClose && <IconButton icon="close" label="Close panel" tone="plain" small onClick={onClose} />}
      </div>
      <Segmented label="Panel" value={tab} onChange={setTab} options={PANEL_TABS.map((t) => ({ value: t, label: t }))} />
      {tab === "Permissions" && perms.map((t, i) => (
        <div key={t} className="flex items-center gap-2.5 text-[13px]"><Icon name="check" size={15} className="text-green" /><span className="flex-1">{t}</span>{i === 2 && <Toggle label={t} checked={perm} onChange={setPerm} />}</div>
      ))}
      {tab === "Settings" && (
        <>
          <div className="flex flex-col gap-1.5"><label htmlFor={`used-${x.id}`} className="text-xs font-medium text-t3">Used by</label>
            <UsedBy id={`used-${x.id}`} first={x.group === "AI models" ? "Script Studio, Agent" : "Composer, Calendar"} /></div>
          <span className="text-xs text-t3">{x.on ? "Connected by Arya" : "Not connected yet"}</span>
        </>
      )}
      {tab === "Logs" && (x.on ? [["Synced", "2 min ago"], ["Used by agent", "1 h ago"], ["Connected", "Nov 2"]] : [["No activity", ""]]).map(([t, w]) => <div key={t} className="flex text-[13px]"><span className="flex-1">{t}</span><span className="text-t3">{w}</span></div>)}
      {x.social ? (x.on && x.accountId ? <Button icon="arrowRight" onClick={() => router.push(`/accounts/${x.accountId}`)}>Manage in Accounts</Button> : <Button variant="primary" icon="plug" onClick={() => openModal("connect", x.id)}>Connect {x.name}</Button>) : x.on ? <Button icon="close" className="text-red" onClick={toggle}>Disconnect</Button> : <Button variant="primary" icon="plug" onClick={toggle}>Connect</Button>}
      {detailLink && <Link href={`/integrations/${x.id}`} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-s2 text-sm font-medium hover:bg-s3"><Icon name="arrowUpRight" size={16} />Open details</Link>}
    </Card>
  );
}

export function IntegrationDetail({ id }: { id: string }) {
  const { items, pending, error } = useItems();
  if (pending) return <Skeleton className="h-96" />;
  if (error) return <ErrorState message={error.message} onRetry={() => location.reload()} />;
  const x = items.find((i) => i.id === id);
  if (!x) return <NotFound what="Integration" backHref="/integrations" backLabel="Integrations" />;
  const rows = x.on ? [["Today 14:02", "Wrote caption for Corn snake", "Agent"], ["Today 11:40", "Synced", "System"], ["Yesterday", "Draft script, 142 words", "Arya"]] : [];
  return (
    <>
      <BackLink href="/integrations">Integrations</BackLink>
      <PageHead title={x.name} subtitle={x.description} actions={x.on ? <Chip color={C.green}>Connected</Chip> : <Chip>Off</Chip>} />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card>
          <h2 className="text-[15px] font-bold">What it does</h2>
          <span className="text-[13px] text-t2">{x.group === "AI models" ? "Used to write scripts, captions and replies. Your brand voice is sent with each request." : x.social ? "Posts the shorts you approve and reads stats and comments." : "Moves files and events between booq and this tool."}</span>
          <h2 className="text-[15px] font-bold">Recent activity</h2>
          {rows.length ? (
            <table className="w-full text-[13px]"><thead><tr className="text-left text-xs text-t3"><th className="py-2 font-medium">When</th><th className="font-medium">What</th><th className="font-medium">By</th></tr></thead><tbody>{rows.map((r) => <tr key={r[0]} className="border-t border-white/5">{r.map((c, i) => <td key={i} className="py-2.5">{c}</td>)}</tr>)}</tbody></table>
          ) : <span className="text-[13px] text-t3">No activity yet. Connect it to see logs here.</span>}
        </Card>
        <Panel x={x} detailLink={false} />
      </div>
    </>
  );
}

function UsedBy({ id, first }: { id: string; first: string }) {
  const [v, setV] = useState(first);
  return <Select id={id} variant="field" label="Used by" value={v} onChange={setV} options={[first, "Agent only", "Everyone"]} />;
}
