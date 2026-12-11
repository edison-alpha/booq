"use client";

import { useConnectors } from "@/lib/stores/connectors-store";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { useConnectAccount } from "@/lib/api/hooks";
import { useCreateWorkspace, useInvite, useMembers, useUpdateIntegration, useUploadAsset, useWorkspaces } from "@/lib/api/resources";
import { PLATFORMS, ROLES, type AssetKind, type Platform, type Role } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { Button } from "@/components/ui/button";
import { Icon, Logo } from "@/components/ui/icon";
import { Modal, Toggle } from "@/components/ui/overlay";
import type { IconName } from "@/lib/icons";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

const input = "h-11 w-full rounded-xl bg-s2 px-3.5 text-sm outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2";

function Field({ label, htmlFor, children, error }: { label: string; htmlFor?: string; children: ReactNode; error?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-medium text-t3">{label}</label>
      {children}
      {error && <span role="alert" className="text-xs text-red">{error}</span>}
    </div>
  );
}

function FieldSelect({ id, value, onChange, options }: { id: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return <Select id={id} variant="field" label={id} value={value} onChange={onChange} options={options} />;
}

const KINDS: { kind: AssetKind; icon: IconName; hint: string }[] = [
  { kind: "Video", icon: "film", hint: "MP4, MOV" },
  { kind: "Audio", icon: "music", hint: "MP3, WAV" },
  { kind: "Image", icon: "image", hint: "PNG, JPG" },
  { kind: "Brand", icon: "star", hint: "SVG, fonts" },
];

export function UploadDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const up = useUploadAsset();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<AssetKind>("Video");
  const [folder, setFolder] = useState("Raw footage");
  const [err, setErr] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr("Give the file a name.");
    up.mutate({ name: name.trim(), kind, size: "12 MB", folder }, { onSuccess: () => { toast.success("Uploaded."); setName(""); onClose(); }, onError: (x) => setErr(x.message) });
  };
  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title="Upload" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="upload" onClick={submit} disabled={up.isPending}>Upload</Button></>}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-white/15 bg-s2 py-8 text-center text-[13px] text-t2 hover:bg-s3">
          <Icon name="upload" size={26} />
          <span>Drop files here or <u>browse</u></span>
          <input type="file" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setName(f.name); setErr(""); } }} />
        </label>
        <Field label="Name" htmlFor="up-name" error={err}>
          <input id="up-name" className={input} value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} placeholder="Corn snake final.mp4" />
        </Field>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Type">
          {KINDS.map((k) => (
            <button type="button" key={k.kind} role="radio" aria-checked={kind === k.kind} onClick={() => setKind(k.kind)} className={cn("flex flex-col items-center gap-1 rounded-xl py-3 text-xs", kind === k.kind ? "bg-blue/20 text-blue2 ring-1 ring-blue" : "bg-s2 hover:bg-s3")}>
              <Icon name={k.icon} size={20} />
              {k.kind}
              <span className="text-[10px] text-t3">{k.hint}</span>
            </button>
          ))}
        </div>
        <Field label="Folder" htmlFor="up-folder"><FieldSelect id="up-folder" value={folder} onChange={setFolder} options={["Raw footage", "Reptile room", "Cat corner", "Small pets", "Brand kit"]} /></Field>
      </form>
    </Modal>
  );
}

export function ConnectDialog({ open, platform, onClose }: { open: boolean; platform: string | null; onClose: () => void }) {
  const connect = useConnectAccount();
  const [handle, setHandle] = useState("");
  const [p, setP] = useState<Platform>("TikTok");
  const cur = (platform && (PLATFORMS as readonly string[]).includes(platform) ? platform : p) as Platform;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const h = handle.trim() || `@biastudio.${cur.toLowerCase()}`;
    connect.mutate({ platform: cur, handle: h.startsWith("@") ? h : `@${h}` }, { onSuccess: () => { toast.success(`${cur} is connecting.`); setHandle(""); onClose(); }, onError: (x) => toast.error(x.message) });
  };
  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title={`Connect ${cur}`} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="plug" onClick={submit} disabled={connect.isPending}>Continue to {cur}</Button></>}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        {!platform && (
          <div className="grid grid-cols-3 gap-2">
            {PLATFORMS.map((x) => (
              <button type="button" key={x} aria-pressed={cur === x} onClick={() => setP(x)} className={cn("flex items-center gap-2 rounded-xl p-2.5 text-[13px]", cur === x ? "bg-blue/20 ring-1 ring-blue" : "bg-s2 hover:bg-s3")}>
                <Logo name={x} size={20} />{x}
              </button>
            ))}
          </div>
        )}
        <Field label="Handle (optional)" htmlFor="cn-handle"><input id="cn-handle" className={input} value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@biastudio" /></Field>
        <span className="text-xs text-t3">You sign in on {cur}&apos;s own page. booq never sees your password. In mock mode the sign-in is simulated.</span>
      </form>
    </Modal>
  );
}

export function McpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const update = useUpdateIntegration();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr("Name the server.");
    try {
      const u = new URL(url);
      if (u.protocol !== "https:" && u.hostname !== "localhost") return setErr("Use an https URL.");
    } catch {
      return setErr("Enter a full URL, like https://mcp.example.com.");
    }
    update.mutate({ id: "mcp", enabled: true, note: name.trim() }, { onSuccess: () => { toast.success(`${name.trim()} added.`); useConnectors.getState().addCustom(name.trim(), url); setName(""); setUrl(""); onClose(); } });
  };
  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title="Add custom MCP" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="plus" onClick={submit}>Add server</Button></>}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <Field label="Name" htmlFor="mcp-name"><input id="mcp-name" className={input} value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} placeholder="My CRM" /></Field>
        <Field label="Server URL" htmlFor="mcp-url" error={err}><input id="mcp-url" className={input} value={url} onChange={(e) => { setUrl(e.target.value); setErr(""); }} placeholder="https://mcp.example.com" inputMode="url" /></Field>
        <span className="text-xs text-t3">The agent can call this server&apos;s tools. It asks before anything that spends money or posts.</span>
      </form>
    </Modal>
  );
}

export function NewWorkspaceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateWorkspace();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [lang, setLang] = useState("Indonesian");
  const [copy, setCopy] = useState(true);
  const [acc, setAcc] = useState<string[]>([]);
  const members = useMembers().data?.data ?? [];
  const [mem, setMem] = useState<string[]>(["AR"]);
  const [err, setErr] = useState("");
  const next = (e?: FormEvent) => {
    e?.preventDefault();
    if (step === 0 && !name.trim()) return setErr("Name the workspace.");
    if (step < 2) return setStep(step + 1);
    create.mutate(name.trim(), { onSuccess: () => { toast.success(`${name.trim()} created.`); setStep(0); setName(""); setAbout(""); onClose(); }, onError: (x) => setErr(x.message) });
  };
  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title="New workspace" footer={<>{step > 0 && <Button onClick={() => setStep(step - 1)}>Back</Button>}<Button variant="primary" onClick={() => next()} disabled={create.isPending}>{step === 2 ? "Create workspace" : "Continue"}</Button></>}>
      <ol className="flex gap-2 text-xs" aria-label="Steps">
        {["Name", "Accounts", "Team"].map((t, i) => (
          <li key={t} aria-current={step === i ? "step" : undefined} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5", step === i ? "bg-blue/20 text-blue2" : step > i ? "bg-green/15 text-green" : "bg-s2 text-t3")}>
            <span className="grid size-4 place-items-center rounded-full bg-black/25 text-[10px]">{step > i ? <Icon name="check" size={10} /> : i + 1}</span>{t}
          </li>
        ))}
      </ol>
      <form onSubmit={next} className="flex flex-col gap-3.5">
        {step === 0 && (
          <>
            <Field label="Name" htmlFor="ws-name" error={err}><input id="ws-name" className={input} value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} placeholder="For example Bia Cooking" /></Field>
            <Field label="What it is about" htmlFor="ws-about"><input id="ws-about" className={input} value={about} onChange={(e) => setAbout(e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Language" htmlFor="ws-lang"><FieldSelect id="ws-lang" value={lang} onChange={setLang} options={["Indonesian", "English", "Both"]} /></Field>
              <Field label="Time zone" htmlFor="ws-tz"><FieldSelect id="ws-tz" value="WIB" onChange={() => {}} options={["WIB", "WITA", "WIT"]} /></Field>
            </div>
            <div className="flex items-center gap-3 text-[13px]"><span className="flex-1 text-t2">Copy brand kit and series from Bia Studio</span><Toggle label="Copy brand kit" checked={copy} onChange={setCopy} /></div>
          </>
        )}
        {step === 1 && (
          <>
            <span className="text-[13px] text-t2">Connect accounts now or later. In mock mode nothing real is linked.</span>
            {PLATFORMS.slice(0, 4).map((p) => (
              <div key={p} className="flex items-center gap-3 text-[13px]"><Logo name={p} size={22} /><span className="flex-1">{p}</span>{acc.includes(p) ? <span className="text-green">Added</span> : <Button size="sm" type="button" icon="plus" onClick={() => setAcc([...acc, p])}>Add</Button>}</div>
            ))}
          </>
        )}
        {step === 2 && (
          <>
            <span className="text-[13px] text-t2">Who should have access?</span>
            {members.filter((m) => m.twoFactor !== "pending").map((m) => (
              <label key={m.id} className="flex cursor-pointer items-center gap-3 text-[13px]"><span className="flex-1">{m.name}</span><Checkbox label={m.name} checked={mem.includes(m.id)} onChange={(on) => setMem(on ? [...mem, m.id] : mem.filter((x) => x !== m.id))} /></label>
            ))}
          </>
        )}
      </form>
    </Modal>
  );
}

export function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const invite = useInvite();
  const ws = useWorkspaces().data?.data ?? [];
  const [emails, setEmails] = useState("");
  const [role, setRole] = useState<Role>("Editor");
  const [err, setErr] = useState("");
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const list = emails.split(/[,\s]+/).filter(Boolean);
    if (!list.length) return setErr("Enter at least one email.");
    const bad = list.find((x) => !/^\S+@\S+\.\S+$/.test(x));
    if (bad) return setErr(`${bad} is not a valid email.`);
    try {
      for (const email of list) await invite.mutateAsync({ email, role });
      toast.success(`${list.length} invite${list.length > 1 ? "s" : ""} added. No email is sent in mock mode.`);
      setEmails("");
      onClose();
    } catch (x) {
      setErr((x as Error).message);
    }
  };
  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title="Invite people" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="send" onClick={() => void submit()} disabled={invite.isPending}>Send invite</Button></>}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <Field label="Emails" htmlFor="inv-emails" error={err}><input id="inv-emails" className={input} value={emails} onChange={(e) => { setEmails(e.target.value); setErr(""); }} placeholder="name@company.com, another@company.com" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Role" htmlFor="inv-role"><FieldSelect id="inv-role" value={role} onChange={(v) => setRole(v as Role)} options={ROLES.filter((r) => r !== "Owner")} /></Field>
          <Field label="Workspace" htmlFor="inv-ws"><FieldSelect id="inv-ws" value={ws[0]?.name ?? "Bia Studio"} onChange={() => {}} options={ws.map((w) => w.name)} /></Field>
        </div>
      </form>
    </Modal>
  );
}

export function Modals() {
  const { modal, modalArg, closeModal } = useUi();
  return (
    <>
      <UploadDialog open={modal === "upload"} onClose={closeModal} />
      <ConnectDialog key={modalArg ?? "any"} open={modal === "connect"} platform={modalArg} onClose={closeModal} />
      <McpDialog open={modal === "mcp"} onClose={closeModal} />
      <NewWorkspaceDialog open={modal === "newworkspace"} onClose={closeModal} />
      <InviteDialog open={modal === "invite"} onClose={closeModal} />
    </>
  );
}
