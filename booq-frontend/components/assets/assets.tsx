"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useShorts } from "@/lib/api/hooks";
import { useAsset, useAssets, useDeleteAsset, useIntegrations, useUpdateAsset, useUpdateIntegration } from "@/lib/api/resources";
import type { Asset, AssetKind } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { C, STAGE_COLOR } from "@/lib/pipeline-meta";
import { useUi } from "@/lib/stores/ui-store";
import { Button, IconButton } from "@/components/ui/button";
import { Icon, Logo } from "@/components/ui/icon";
import { BackLink, KV, NotFound } from "@/components/ui/layout";
import { Segmented } from "@/components/ui/overlay";
import { Card, Chip, PageHead, Skeleton } from "@/components/ui/primitives";
import { EmptyState, ErrorState } from "@/components/ui/states";
import type { IconName } from "@/lib/icons";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

const TABS = ["All", "Video", "3D set", "Audio", "Image", "Brand"] as const;
const SORTS = ["Newest", "Oldest", "Name", "Largest"] as const;
const KIND_COLOR: Record<AssetKind, string> = { Video: C.blue, "3D set": C.violet, Audio: C.pink, Image: C.amber, Brand: C.green };
const KIND_ICON: Record<AssetKind, IconName> = { Video: "film", "3D set": "box", Audio: "music", Image: "image", Brand: "star" };
const FOLDERS: [string, number][] = [["Raw footage", 2], ["Reptile room", 3], ["Cat corner", 1], ["Small pets", 1], ["Brand kit", 3]];
const tabLabel = (t: string) => (t === "3D set" ? "3D sets" : t === "Brand" ? "Brand kit" : t === "All" || t === "Audio" ? t : `${t}s`);
const idNum = (a: Asset) => Number(a.id.replace(/\D/g, "")) || 0;
const sizeMb = (a: Asset) => {
  const m = /([\d.]+)\s*(GB|MB|KB)/.exec(a.size);
  return m ? Number(m[1]) * (m[2] === "GB" ? 1024 : m[2] === "KB" ? 1 / 1024 : 1) : 0;
};
const coverOf = (a: Asset) => (a.kind === "Video" || a.kind === "Image" || a.kind === "3D set" ? `/media/frame${idNum(a) % 10}.jpg` : null);

export function Wave({ n, color, seed, h }: { n: number; color: string; seed: number; h: number }) {
  const bars = useMemo(() => Array.from({ length: n }, (_, i) => 0.25 + 0.75 * Math.abs(Math.sin((i + 1) * seed * 1.7) * Math.cos(i * 0.37 + seed))), [n, seed]);
  return (
    <span className="flex w-full items-center gap-px" style={{ height: h }} aria-hidden>
      {bars.map((b, i) => <i key={i} className="flex-1 rounded-full" style={{ height: `${b * 100}%`, background: color }} />)}
    </span>
  );
}

function Thumb({ a, tall }: { a: Asset; tall?: number }) {
  const cover = coverOf(a);
  return (
    <div className="relative grid w-full place-items-center overflow-hidden rounded-xl bg-s3" style={{ height: tall ?? 150 }}>
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cover} alt="" className="size-full object-cover" />
      ) : a.kind === "Audio" ? (
        <div className="flex w-full flex-col items-center gap-3.5 px-6"><Wave n={40} color={C.pink} seed={a.id.length + 3} h={44} />{a.duration && <span className="font-mono text-xs text-t3">{a.duration}</span>}</div>
      ) : a.kind === "Brand" ? (
        <div className="flex flex-col items-center gap-3.5"><Logo name="booq" size={48} /><span className="text-[13px] text-t3">{a.meta || "Brand file"}</span></div>
      ) : (
        <div className="flex flex-col items-center gap-2.5" style={{ color: KIND_COLOR[a.kind] }}><Icon name={KIND_ICON[a.kind]} size={32} /><span className="text-[13px] text-t3">{a.kind}</span></div>
      )}
      {cover && a.kind === "Video" && <span className="absolute inset-0 grid place-items-center"><span className="grid size-[22px] place-items-center rounded-full bg-black/50"><Icon name="play" size={11} className="text-white" /></span></span>}
      {cover && a.duration && <span className="absolute bottom-1.5 right-1.5 rounded bg-black/60 px-1.5 font-mono text-[11px] text-white">{a.duration}</span>}
    </div>
  );
}

const pill = "inline-flex h-10 items-center gap-2 rounded-full bg-s1 px-4 text-sm font-medium outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2";

export function Assets() {
  const q = useAssets();
  const ints = useIntegrations();
  const updInt = useUpdateIntegration();
  const del = useDeleteAsset();
  const openModal = useUi((u) => u.openModal);
  const router = useRouter();
  const [view, setView] = useQueryState("view", parseAsStringLiteral(["grid", "list"] as const).withDefault("grid"));
  const [tab, setTab] = useQueryState("kind", parseAsStringLiteral(TABS).withDefault("All"));
  const [folder, setFolder] = useQueryState("folder", parseAsString);
  const [sort, setSort] = useState<(typeof SORTS)[number]>("Newest");
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState<string[]>([]);

  const all = q.data?.data ?? [];
  const drive = ints.data?.data.find((i) => i.id === "googledrive");
  const driveOn = !!drive?.enabled;
  const list = useMemo(() => {
    let l = all.filter((a) => (tab === "All" || a.kind === tab) && (!folder || a.folder === folder) && (!query || a.name.toLowerCase().includes(query.toLowerCase())));
    l = [...l].sort(sort === "Oldest" ? (a, b) => idNum(a) - idNum(b) : sort === "Name" ? (a, b) => a.name.localeCompare(b.name) : sort === "Largest" ? (a, b) => sizeMb(b) - sizeMb(a) : (a, b) => idNum(b) - idNum(a));
    return l;
  }, [all, tab, folder, query, sort]);
  const used = 62.4;
  const parts: [string, string, number][] = [["Videos", C.blue, used * 0.56], ["3D sets", C.violet, used * 0.25], ["Audio", C.pink, used * 0.12], ["Images", C.amber, used * 0.07]];
  const count = (k: string) => (k === "All" ? all.length : all.filter((a) => a.kind === k).length);
  const toggleDrive = () => updInt.mutate({ id: "googledrive", enabled: !driveOn }, { onSuccess: () => toast.success(driveOn ? "Google Drive disconnected." : "Google Drive connected.") });
  const pick = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const delSel = async () => {
    for (const id of sel) await del.mutateAsync(id).catch((e: Error) => toast.error(e.message));
    toast.success(`${sel.length} deleted.`);
    setSel([]);
  };

  return (
    <>
      <PageHead
        title="Asset Library"
        subtitle="Renders, 3D sets, voice-overs, music and brand files for Bia Studio."
        actions={
          <>
            <Segmented label="View" value={view} onChange={(v) => void setView(v)} options={[{ value: "grid", label: "Grid" }, { value: "list", label: "List" }]} />
            {!driveOn && <Button icon="plug" onClick={toggleDrive}>Connect Drive</Button>}
            <Button variant="primary" icon="upload" onClick={() => openModal("upload")}>Upload</Button>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card className="flex-row items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-s2"><Icon name="server" size={22} /></span>
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <div className="flex text-sm"><b className="flex-1">Storage</b><span className="text-[13px] text-t3">{used} GB of 100 GB</span></div>
            <div className="flex h-2 overflow-hidden rounded-full bg-s3">{parts.map(([t, c, v]) => <i key={t} title={t} style={{ width: `${v}%`, background: c }} />)}</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-t2">{parts.map(([t, c, v]) => <span key={t} className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: c }} />{t} {Math.round(v)} GB</span>)}</div>
          </div>
        </Card>
        <Card className="flex-row items-center gap-3">
          <Logo name="GoogleDrive" size={30} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5"><b className="text-[13px]">{driveOn ? "Google Drive is connected" : "Google Drive is not connected"}</b><span className="text-xs text-t3">{driveOn ? 'New footage from "Bia raw" lands here every hour.' : "Connect it to pull raw footage into this library."}</span></div>
          {driveOn ? <Chip color={C.green}>Connected</Chip> : <Button size="sm" icon="plug" onClick={toggleDrive}>Connect</Button>}
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Type" className="flex gap-1 overflow-x-auto rounded-full bg-s1 p-1">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => void setTab(t)} className={cn("inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium", tab === t ? "bg-s4 text-t1" : "text-t2 hover:text-t1")}>
              {tabLabel(t)}<span className="text-t3">{count(t)}</span>
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <Select label="Folder" value={folder ?? "Any series"} onChange={(v) => void setFolder(v === "Any series" ? null : v)} options={["Any series", ...FOLDERS.map((f) => f[0])]} />
        <Select label="Sort" value={sort} onChange={setSort} options={SORTS.map((o) => ({ value: o, label: `Sort: ${o}` }))} />
        <label className="relative"><span className="sr-only">Search assets</span><Icon name="search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-t3" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search assets" className="h-10 w-48 rounded-full bg-s1 pl-10 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue2" /></label>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {FOLDERS.map(([n, c]) => (
          <button key={n} aria-pressed={folder === n} onClick={() => void setFolder(folder === n ? null : n)} className={cn("flex items-center gap-3 rounded-2xl bg-s1 p-3 text-left transition hover:bg-s2", folder === n && "ring-1 ring-blue")}>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-s2"><Icon name="folder" size={18} /></span>
            <span className="flex min-w-0 flex-col"><span className="truncate text-[13px]">{n}</span><span className="text-xs text-t3">{c} files</span></span>
          </button>
        ))}
      </div>

      {sel.length > 0 && (
        <div role="toolbar" aria-label="Selection" className="flex flex-wrap items-center gap-3 rounded-2xl bg-s3 px-4 py-2.5 text-[13px] shadow-pop">
          <b>{sel.length} selected</b>
          <Button size="sm" icon="download" onClick={() => toast("Download started (simulated).")}>Download</Button>
          <Button size="sm" icon="trash" onClick={() => void delSel()}>Delete</Button>
          <span className="flex-1" />
          <IconButton icon="close" label="Clear selection" tone="plain" small onClick={() => setSel([])} />
        </div>
      )}

      {q.isPending && <Skeleton className="h-64" />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.isSuccess && list.length === 0 && <Card><EmptyState icon="folder" title="No files here" hint={folder ? "This folder is empty." : "Upload footage, voices or brand files."} action={<Button icon="upload" onClick={() => openModal("upload")}>Upload</Button>} /></Card>}
      {q.isSuccess && list.length > 0 && view === "grid" && (
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-4">
          {list.map((a) => (
            <Card key={a.id} className={cn("gap-2.5 p-3 transition hover:bg-s2", sel.includes(a.id) && "ring-1 ring-blue")}>
              <Link href={`/assets/${a.id}`} aria-label={`Open ${a.name}`}><Thumb a={a} /></Link>
              <div className="flex items-center gap-2 text-[13px]">
                <Checkbox label={`Select ${a.name}`} checked={sel.includes(a.id)} onChange={() => pick(a.id)} />
                <Link href={`/assets/${a.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{a.name}</Link>
              </div>
              <div className="flex items-center gap-2 text-xs text-t3"><Chip color={KIND_COLOR[a.kind]}>{a.kind === "Brand" ? "Brand kit" : a.kind}</Chip><span className="truncate">{a.size}{a.meta ? ` · ${a.meta}` : ""}</span></div>
            </Card>
          ))}
        </div>
      )}
      {q.isSuccess && list.length > 0 && view === "list" && (
        <div className="overflow-x-auto rounded-card bg-s1">
          <table className="w-full text-[13px]">
            <thead><tr className="text-left text-xs text-t3"><th className="w-10 px-4 py-3" /><th className="px-2 py-3 font-medium">Name</th><th className="px-2 py-3 font-medium">Type</th><th className="px-2 py-3 font-medium max-md:hidden">Folder</th><th className="px-2 py-3 text-right font-medium">Size</th><th className="px-4 py-3 font-medium max-lg:hidden">Used in</th></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id} onClick={() => router.push(`/assets/${a.id}`)} className="cursor-pointer border-t border-white/5 hover:bg-s2/50">
                  <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}><Checkbox label={`Select ${a.name}`} checked={sel.includes(a.id)} onChange={() => pick(a.id)} /></td>
                  <td className="px-2 py-2.5"><Link href={`/assets/${a.id}`} className="font-medium hover:underline">{a.name}</Link></td>
                  <td className="px-2 py-2.5"><Chip color={KIND_COLOR[a.kind]}>{a.kind}</Chip></td>
                  <td className="px-2 py-2.5 max-md:hidden">{a.folder}</td>
                  <td className="px-2 py-2.5 text-right">{a.size}</td>
                  <td className="px-4 py-2.5 text-t3 max-lg:hidden">{a.meta}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function AssetDetail({ id }: { id: string }) {
  const q = useAsset(id);
  const shorts = useShorts().data?.data ?? [];
  const upd = useUpdateAsset();
  const del = useDeleteAsset();
  const router = useRouter();
  const [name, setName] = useState<string | null>(null);
  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <NotFound what="File" backHref="/assets" backLabel="Asset library" />;
  const a = q.data;
  const usedIn = shorts.filter((s) => a.usedIn.includes(s.title));
  const rows: [string, ReactNode][] = [["Type", a.kind], ["Size", a.size], ["Length", a.duration ?? "n/a"], ["Source", a.meta || "Uploaded"], ["Workspace", "Bia Studio"]];
  return (
    <>
      <BackLink href="/assets">Asset library</BackLink>
      <PageHead title={a.name} subtitle={`${a.kind} · ${a.size} · ${a.folder}`} actions={<><Button size="sm" icon="download" onClick={() => toast("Download started (simulated).")}>Download</Button><Button size="sm" variant="primary" icon="film" onClick={() => router.push("/script")}>Use in a script</Button></>} />
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card><Thumb a={a} tall={380} /></Card>
        <div className="flex flex-col gap-4">
          <Card>
            <h2 className="text-[15px] font-bold">Details</h2>
            {rows.map(([k, v]) => <KV key={k} label={k}>{v}</KV>)}
            <KV label="Folder">
              <Select label="Folder" variant="ghost" value={a.folder} onChange={(v) => upd.mutate({ id: a.id, folder: v }, { onSuccess: () => toast.success("Moved.") })} options={FOLDERS.map((f) => f[0])} />
            </KV>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="asset-name" className="text-xs font-medium text-t3">Name</label>
              <input id="asset-name" value={name ?? a.name} onChange={(e) => setName(e.target.value)} onBlur={() => { if (name && name.trim() && name !== a.name) upd.mutate({ id: a.id, name: name.trim() }, { onSuccess: () => toast.success("Renamed.") }); setName(null); }} className="h-11 rounded-xl bg-s2 px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue2" />
            </div>
          </Card>
          <Card>
            <h2 className="text-[15px] font-bold">Used in</h2>
            {usedIn.length ? usedIn.map((s) => (
              <Link key={s.id} href={`/shorts/${s.id}`} className="flex items-center gap-3 text-[13px] hover:underline"><span className="flex-1">{s.title}</span><span className="inline-flex items-center gap-1.5 text-xs text-t2"><i className="size-2 rounded-full" style={{ background: STAGE_COLOR[s.stage] }} />{s.stage}</span></Link>
            )) : <span className="text-[13px] text-t3">Not used in any short yet.</span>}
          </Card>
          <Button icon="trash" className="text-red" onClick={() => del.mutate(a.id, { onSuccess: () => { toast.success("Deleted."); router.push("/assets"); }, onError: (e) => toast.error(e.message) })}>Delete file</Button>
        </div>
      </div>
    </>
  );
}
