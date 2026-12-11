"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  useApiKeys,
  useCreateKey,
  useDeleteKey,
  useDeleteWorkspace,
  useMembers,
  usePrefs,
  useUpdatePrefs,
  useUpdateWorkspace,
  useWorkspaces,
} from "@/lib/api/resources";
import type { Prefs, Workspace } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { Button, IconButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal, Toggle } from "@/components/ui/overlay";
import { Card, Chip, PageHead, ProgressBar, Skeleton } from "@/components/ui/primitives";
import { Select } from "@/components/ui/select";
import { SectionHead } from "@/components/ui/layout";
import { ErrorState } from "@/components/ui/states";
import type { IconName } from "@/lib/icons";

const SECTIONS = [
  { id: "general", label: "General", icon: "settings" },
  { id: "voice", label: "Brand voice", icon: "mic" },
  { id: "posting", label: "Posting", icon: "send" },
  { id: "notifications", label: "Notifications", icon: "bell" },
  { id: "billing", label: "Billing and plan", icon: "card" },
  { id: "keys", label: "API keys", icon: "key" },
  { id: "security", label: "Security", icon: "shield" },
  { id: "danger", label: "Delete workspace", icon: "trash" },
] as const satisfies readonly { id: string; label: string; icon: IconName }[];
type SectionId = (typeof SECTIONS)[number]["id"];

const LANGS = ["Indonesian", "English", "Both"] as const;
const ZONES = ["Asia/Jakarta (WIB)", "Asia/Makassar (WITA)", "Asia/Jayapura (WIT)"];
const TIMES = ["19:00 and 12:30", "Best times from analytics", "09:00"];
// Plan limits are mock numbers until billing exists.
const USAGE = { credits: [2620, 5000], minutes: [312, 400], storage: [38, 100] } as const;
const INVOICES = [
  ["Dec 4, 2026", "Pro plan, December", "$49.00"],
  ["Nov 4, 2026", "Pro plan, November", "$49.00"],
  ["Oct 4, 2026", "Pro plan, October", "$49.00"],
];

const input = "h-11 w-full rounded-xl bg-s2 px-3.5 text-sm outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2";

function Field({ label, htmlFor, children, hint }: { label: string; htmlFor?: string; children: ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] text-t2">
        {label}
      </label>
      {children}
      {hint && <span className="text-xs text-t3">{hint}</span>}
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-[13px]">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-t2">{label}</span>
        {hint && <span className="text-xs text-t3">{hint}</span>}
      </span>
      {children}
    </div>
  );
}

export function Settings() {
  const [section, setSection] = useQueryState("s", parseAsStringLiteral(SECTIONS.map((s) => s.id)).withDefault("general"));
  const wsName = useUi((u) => u.workspace);
  const wsQ = useWorkspaces();
  const prefsQ = usePrefs();
  const update = useUpdateWorkspace();

  const ws = wsQ.data?.data.find((w) => w.name === wsName) ?? wsQ.data?.data[0];
  const [draft, setDraft] = useState<Partial<Workspace>>({});
  useEffect(() => setDraft({}), [ws?.id]);

  if (wsQ.isPending || prefsQ.isPending)
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96" />
      </div>
    );
  if (wsQ.isError) return <ErrorState message={wsQ.error.message} onRetry={() => wsQ.refetch()} />;
  if (prefsQ.isError) return <ErrorState message={prefsQ.error.message} onRetry={() => prefsQ.refetch()} />;
  if (!ws) return <ErrorState message="No workspace found." onRetry={() => wsQ.refetch()} />;

  const w = { ...ws, ...draft };
  const dirty = Object.keys(draft).length > 0;
  const set = <K extends keyof Workspace>(k: K, v: Workspace[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const save = () =>
    update.mutate(
      { id: ws.id, ...draft },
      { onSuccess: () => { toast.success("Settings saved."); setDraft({}); }, onError: (e) => toast.error(e.message) },
    );

  return (
    <>
      <PageHead
        title="Settings"
        subtitle={`Settings for ${ws.name}.`}
        actions={
          <Button variant="primary" icon="check" disabled={!dirty || update.isPending} onClick={save}>
            {update.isPending ? "Saving..." : "Save changes"}
          </Button>
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="flex gap-0.5 overflow-x-auto rounded-card bg-s1 p-2 lg:sticky lg:top-20 lg:flex-col">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              aria-current={section === s.id ? "page" : undefined}
              onClick={() => void setSection(s.id)}
              className={cn("mi shrink-0 whitespace-nowrap lg:w-full", section === s.id ? "bg-s2" : "text-t2", s.id === "danger" && "text-red")}
            >
              <Icon name={s.icon} size={16} />
              {s.label}
            </button>
          ))}
        </nav>
        <div className="flex min-w-0 flex-col gap-4">
          <Body id={section} w={w} set={set} prefs={prefsQ.data} />
        </div>
      </div>
    </>
  );
}

function Body({ id, w, set, prefs }: { id: SectionId; w: Workspace; set: <K extends keyof Workspace>(k: K, v: Workspace[K]) => void; prefs: Prefs }) {
  switch (id) {
    case "general":
      return (
        <Card>
          <SectionHead title="Workspace" />
          <Field label="Name" htmlFor="ws-name">
            <input id="ws-name" value={w.name} onChange={(e) => set("name", e.target.value)} className={input} />
          </Field>
          <Field label="Description" htmlFor="ws-about">
            <input id="ws-about" value={w.about ?? ""} onChange={(e) => set("about", e.target.value)} placeholder="What this workspace is about" className={input} />
          </Field>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Language" htmlFor="ws-lang">
              <Select id="ws-lang" variant="field" label="Language" value={w.language ?? "Indonesian"} onChange={(v) => set("language", v)} options={LANGS} />
            </Field>
            <Field label="Time zone" htmlFor="ws-tz">
              <Select id="ws-tz" variant="field" label="Time zone" value={w.timezone ?? ZONES[0]} onChange={(v) => set("timezone", v)} options={ZONES} />
            </Field>
          </div>
        </Card>
      );
    case "voice":
      return (
        <Card>
          <SectionHead title="Brand voice" subtitle="Claude uses this for scripts, captions and replies" />
          <textarea
            aria-label="Brand voice"
            rows={6}
            value={w.brandVoice}
            onChange={(e) => set("brandVoice", e.target.value)}
            className="w-full resize-y rounded-xl bg-s2 px-3.5 py-3 text-sm leading-relaxed outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2"
            placeholder="Calm expert, a little funny. Short sentences."
          />
          <span className="text-xs text-t3">{w.brandVoice.length} characters</span>
        </Card>
      );
    case "posting":
      return <PostingCard w={w} set={set} prefs={prefs} />;
    case "notifications":
      return <NotificationsCard prefs={prefs} />;
    case "billing":
      return <BillingCards w={w} set={set} />;
    case "keys":
      return <KeysCard />;
    case "security":
      return <SecurityCard prefs={prefs} />;
    case "danger":
      return <DangerCard w={w} />;
  }
}

function PostingCard({ w, set, prefs }: { w: Workspace; set: <K extends keyof Workspace>(k: K, v: Workspace[K]) => void; prefs: Prefs }) {
  const up = useUpdatePrefs();
  const flip = (k: keyof Prefs) => (v: boolean) => up.mutate({ [k]: v }, { onError: (e) => toast.error(e.message) });
  const times = w.postingTimes.join(" and ");
  return (
    <Card>
      <SectionHead title="Posting" />
      <Field label="Default times" htmlFor="ws-times">
        <Select
          id="ws-times"
          variant="field"
          label="Default times"
          value={TIMES.includes(times) ? times : (TIMES[0] as string)}
          onChange={(v) => set("postingTimes", v === TIMES[0] ? ["19:00", "12:30"] : v === TIMES[2] ? ["09:00"] : ["Best times from analytics"])}
          options={TIMES}
        />
      </Field>
      <Row label="Ask before the agent posts" hint="Posts wait in Needs approval until you approve them.">
        <Toggle label="Ask before the agent posts" checked={prefs.agentAskPost} onChange={flip("agentAskPost")} />
      </Row>
      <Row label="Ask before the agent spends credits">
        <Toggle label="Ask before the agent spends credits" checked={prefs.agentAskSpend} onChange={flip("agentAskSpend")} />
      </Row>
      <Row label="Agent can read comments and stats">
        <Toggle label="Agent can read comments and stats" checked={prefs.agentRead} onChange={flip("agentRead")} />
      </Row>
      <Row label="Agent can draft replies">
        <Toggle label="Agent can draft replies" checked={prefs.agentReply} onChange={flip("agentReply")} />
      </Row>
    </Card>
  );
}

function NotificationsCard({ prefs }: { prefs: Prefs }) {
  const up = useUpdatePrefs();
  const items: [keyof Prefs, string][] = [
    ["notifyFail", "A job fails"],
    ["notifyReady", "A short is ready to approve"],
    ["notifyBudget", "Credits drop under 10%"],
    ["weeklyDigest", "Weekly report"],
  ];
  return (
    <Card>
      <SectionHead title="Email me when" />
      {items.map(([k, t]) => (
        <Row key={k} label={t}>
          <Toggle label={t} checked={Boolean(prefs[k])} onChange={(v) => up.mutate({ [k]: v }, { onError: (e) => toast.error(e.message) })} />
        </Row>
      ))}
    </Card>
  );
}

function BillingCards({ w, set }: { w: Workspace; set: <K extends keyof Workspace>(k: K, v: Workspace[K]) => void }) {
  const members = useMembers();
  const seats = members.data?.data.length ?? 0;
  const usage: [string, number, number, string][] = [
    ["Credits", ...USAGE.credits, ""],
    ["Render minutes", ...USAGE.minutes, " min"],
    ["Storage", ...USAGE.storage, " GB"],
    ["Seats", seats, 5, ""],
  ];
  const num = (v: string) => (Number.isFinite(Number(v)) && v !== "" ? Math.max(0, Number(v)) : 0);
  return (
    <>
      <Card>
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-s3 text-blue2">
            <Icon name="star" size={18} />
          </span>
          <span className="flex flex-1 flex-col">
            <b>Pro plan</b>
            <span className="text-xs text-t3">$49 a month · renews Jan 4, 2027</span>
          </span>
          <Button size="sm" onClick={() => toast.info("Plan changes are not available in the demo.")}>
            Change plan
          </Button>
        </div>
      </Card>
      <Card>
        <SectionHead title="Usage this month" />
        {usage.map(([t, u, cap, s]) => (
          <div key={t} className="flex flex-col gap-1.5">
            <div className="flex text-[13px]">
              <span className="flex-1 text-t2">{t}</span>
              <b>
                {u.toLocaleString("en-US")}
                {s} of {cap.toLocaleString("en-US")}
                {s}
              </b>
            </div>
            <ProgressBar value={u / cap} tone={u / cap > 0.85 ? "amber" : "blue"} />
          </div>
        ))}
      </Card>
      <Card>
        <SectionHead title="Spending limits" subtitle={`$${w.spentMonthUsd.toFixed(2)} spent this month`} />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Daily limit (USD)" htmlFor="lim-day" hint="The agent stops and asks when a day reaches this.">
            <input id="lim-day" type="number" min={0} value={w.dailyBudgetUsd} onChange={(e) => set("dailyBudgetUsd", num(e.target.value))} className={input} />
          </Field>
          <Field label="Monthly limit (USD)" htmlFor="lim-month" hint="Must be at least the daily limit.">
            <input id="lim-month" type="number" min={0} value={w.monthlyBudgetUsd} onChange={(e) => set("monthlyBudgetUsd", num(e.target.value))} className={input} />
          </Field>
        </div>
        <ProgressBar value={w.monthlyBudgetUsd ? w.spentMonthUsd / w.monthlyBudgetUsd : 0} tone={w.spentMonthUsd / (w.monthlyBudgetUsd || 1) > 0.85 ? "amber" : "blue"} />
      </Card>
      <Card flush>
        <div className="p-5 pb-2">
          <SectionHead title="Invoices" />
        </div>
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-xs text-t3">
              <th className="px-5 py-2 font-medium">Date</th>
              <th className="px-2 py-2 font-medium">Item</th>
              <th className="px-2 py-2 text-right font-medium">Amount</th>
              <th className="w-14 px-5" />
            </tr>
          </thead>
          <tbody>
            {INVOICES.map(([d, item, amt]) => (
              <tr key={d} className="border-t border-line">
                <td className="px-5 py-3">{d}</td>
                <td className="px-2 py-3">{item}</td>
                <td className="px-2 py-3 text-right tabular-nums">{amt}</td>
                <td className="px-5 py-2 text-right">
                  <IconButton icon="download" label={`Download invoice ${d}`} tone="plain" small onClick={() => toast.info("Invoices are sample data in the demo.")} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

function KeysCard() {
  const q = useApiKeys();
  const create = useCreateKey();
  const del = useDeleteKey();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const keys = q.data?.data ?? [];

  const close = () => {
    setOpen(false);
    setName("");
    setSecret(null);
  };
  const submit = () =>
    create.mutate(name, { onSuccess: (k) => setSecret(k.secret), onError: (e) => toast.error(e.message) });

  return (
    <Card>
      <SectionHead
        title="API keys"
        subtitle="For n8n, Zapier or your own scripts. Keys are shown once when made."
        actions={
          <Button size="sm" variant="primary" icon="plus" onClick={() => setOpen(true)}>
            New key
          </Button>
        }
      />
      {q.isPending && <Skeleton className="h-14" />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.isSuccess && keys.length === 0 && <span className="text-[13px] text-t3">No keys yet.</span>}
      {keys.map((k) => (
        <div key={k.id} className="flex items-center gap-3 rounded-[14px] bg-s2 px-3.5 py-3">
          <Icon name="key" size={16} />
          <span className="flex min-w-0 flex-1 flex-col">
            <b className="truncate text-[13px]">{k.name}</b>
            <span className="text-xs text-t3">
              Created {formatDistanceToNowStrict(new Date(k.createdAt))} ago{k.lastUsed ? ` · last used ${k.lastUsed}` : " · never used"}
            </span>
          </span>
          <span className="hidden font-mono text-xs text-t3 sm:block">booq_••••••••</span>
          <IconButton icon="trash" label={`Delete key ${k.name}`} tone="plain" small onClick={() => del.mutate(k.id, { onSuccess: () => toast.success("Key deleted."), onError: (e) => toast.error(e.message) })} />
        </div>
      ))}
      <Modal
        open={open}
        onOpenChange={(o) => !o && close()}
        title={secret ? "Copy your key now" : "New API key"}
        footer={
          secret ? (
            <>
              <Button onClick={() => navigator.clipboard.writeText(secret).then(() => toast.success("Key copied."), () => toast.error("Could not copy the key."))} icon="copy">
                Copy key
              </Button>
              <Button variant="primary" onClick={close}>
                Done
              </Button>
            </>
          ) : (
            <>
              <Button variant="quiet" onClick={close}>
                Cancel
              </Button>
              <Button variant="primary" disabled={!name.trim() || create.isPending} onClick={submit}>
                {create.isPending ? "Creating..." : "Create key"}
              </Button>
            </>
          )
        }
      >
        {secret ? (
          <div className="flex flex-col gap-2">
            <code className="break-all rounded-xl bg-s2 px-3.5 py-3 font-mono text-[13px]">{secret}</code>
            <span className="text-xs text-t3">You will not see this key again. Store it somewhere safe.</span>
          </div>
        ) : (
          <Field label="Name" htmlFor="key-name">
            <input id="key-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && submit()} placeholder="For example n8n production" className={input} />
          </Field>
        )}
      </Modal>
    </Card>
  );
}

function SecurityCard({ prefs }: { prefs: Prefs }) {
  const up = useUpdatePrefs();
  const members = useMembers();
  const off = useMemo(() => (members.data?.data ?? []).filter((m) => m.twoFactor === "off"), [members.data]);
  return (
    <Card>
      <SectionHead title="Security" />
      <Row label="Require two-step sign-in for everyone">
        <Toggle label="Require two-step sign-in for everyone" checked={Boolean(prefs.require2fa)} onChange={(v) => up.mutate({ require2fa: v }, { onError: (e) => toast.error(e.message) })} />
      </Row>
      <Row label="Sign in with Google" hint="Google is the only way to sign in to booq.">
        <Chip tone="green">Always on</Chip>
      </Row>
      <span className="text-xs text-t3">
        {off.length ? `${off.map((m) => m.name.split(" ")[0]).join(", ")} ${off.length === 1 ? "has" : "have"} two-step sign-in off.` : "Everyone has two-step sign-in on."}
      </span>
    </Card>
  );
}

function DangerCard({ w }: { w: Workspace }) {
  const del = useDeleteWorkspace();
  const all = useWorkspaces();
  const setWorkspace = useUi((u) => u.setWorkspace);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const others = (all.data?.data ?? []).filter((x) => x.id !== w.id);
  return (
    <Card className="border border-red/40">
      <SectionHead title="Delete workspace" subtitle={`This removes every short, post and file in ${w.name}.`} />
      <div>
        <Button variant="danger" icon="trash" disabled={others.length === 0} onClick={() => setOpen(true)}>
          Delete {w.name}
        </Button>
      </div>
      {others.length === 0 && <span className="text-xs text-t3">You need at least one other workspace before you can delete this one.</span>}
      <Modal
        open={open}
        onOpenChange={(o) => { setOpen(o); if (!o) setTyped(""); }}
        title={`Delete ${w.name}?`}
        footer={
          <>
            <Button variant="quiet" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={typed !== w.name || del.isPending}
              onClick={() =>
                del.mutate(w.id, {
                  onSuccess: () => {
                    setWorkspace(others[0]?.name ?? "");
                    toast.success("Workspace deleted.");
                    setOpen(false);
                  },
                  onError: (e) => toast.error(e.message),
                })
              }
            >
              Delete workspace
            </Button>
          </>
        }
      >
        <Field label={`Type ${w.name} to confirm`} htmlFor="del-confirm">
          <input id="del-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} className={input} autoComplete="off" />
        </Field>
      </Modal>
    </Card>
  );
}
