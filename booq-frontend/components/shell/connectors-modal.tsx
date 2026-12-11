"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { allConnectors, useConnectors } from "@/lib/stores/connectors-store";
import { CMOST, CONNECTORS, CONNECTOR_CATS, CSTART, CSTRIP, type Connector } from "@/lib/connectors-catalog";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { IconButton } from "@/components/ui/button";
import { Icon, Logo } from "@/components/ui/icon";

type Tab = "disc" | "mine";

function Mark({ x, size = 44 }: { x: Connector; size?: number }) {
  if (x.kit || x.custom) {
    return (
      <span className="grid shrink-0 place-items-center rounded-xl bg-s3 text-t2" style={{ width: size, height: size }}>
        <Icon name={x.custom ? "plug" : "layers"} size={Math.round(size * 0.45)} />
      </span>
    );
  }
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden rounded-xl bg-s3" style={{ width: size, height: size }}>
      <Logo name={x.id} size={Math.round(size * 0.6)} />
    </span>
  );
}

function Row({ x }: { x: Connector }) {
  const on = useConnectors((s) => !!s.on[x.id]);
  const toggle = useConnectors((s) => s.toggle);
  const verb = x.kit ? ["Add", "Added"] : ["Connect", "Connected"];
  const flip = () => {
    const nowOn = toggle(x.id);
    if (nowOn) toast.success(`${x.name} ${x.kit ? "added" : "connected"} in the demo. Nothing is sent to a real service.`);
    else toast(`${x.name} ${x.kit ? "removed" : "disconnected"}`);
  };
  return (
    <div className="group flex items-center gap-3 rounded-2xl p-2.5 hover:bg-s2">
      <Mark x={x} />
      <div className="flex min-w-0 flex-1 flex-col">
        <b className="truncate text-sm">{x.name}</b>
        <span className="truncate text-[13px] text-t2">{x.description}</span>
        {x.kit && (
          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-t3">
            {x.kit.logos.map((l) => (
              <Logo key={l} name={l} size={13} />
            ))}
            +{x.kit.more} · {x.kit.skills} skills
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={flip}
        aria-pressed={on}
        aria-label={on ? `${x.name}: ${verb[1]}. Click to ${x.kit ? "remove" : "disconnect"}` : `${verb[0]} ${x.name}`}
        className={cn(
          "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-blue2",
          on ? "bg-green/15 text-green hover:bg-red/15 hover:text-red" : "bg-s3 text-t1 hover:bg-s4",
        )}
      >
        {on && <Icon name="check" size={14} />}
        {on ? verb[1] : verb[0]}
      </button>
    </div>
  );
}

function Grid({ items }: { items: Connector[] }) {
  return (
    <div className="grid gap-x-3 gap-y-0.5 md:grid-cols-2">
      {items.map((x) => (
        <Row key={x.id} x={x} />
      ))}
    </div>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="flex items-center gap-2 px-2.5 text-sm font-bold">
        {title}
        {count !== undefined && <span className="font-normal text-t3">{count}</span>}
      </h3>
      {children}
    </section>
  );
}

function Empty({ icon, title, hint }: { icon: "plug" | "search"; title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-s2 px-4 py-9 text-center">
      <Icon name={icon} size={22} className="text-t3" />
      <b>{title}</b>
      <span className="text-[13px] text-t2">{hint}</span>
    </div>
  );
}

export function ConnectorsModal() {
  const open = useUi((u) => u.modal === "connectors");
  const { closeModal, openModal } = useUi();
  const custom = useConnectors((s) => s.custom);
  const on = useConnectors((s) => s.on);
  const [tab, setTab] = useState<Tab>("disc");
  const [cat, setCat] = useState<(typeof CONNECTOR_CATS)[number]>("All");
  const [q, setQ] = useState("");
  const [more, setMore] = useState(false);
  const all = allConnectors(custom);
  const byId = (id: string) => all.find((x) => x.id === id)!;
  const term = q.trim().toLowerCase();
  const match = (x: Connector) => (tab === "mine" || cat === "All" || x.cat === cat) && (!term || `${x.name} ${x.description}`.toLowerCase().includes(term));
  const github = byId("GitHub");
  const githubOn = !!on.GitHub;
  const toggle = useConnectors((s) => s.toggle);

  const cats = (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category">
      {CONNECTOR_CATS.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={cat === c}
          onClick={() => {
            setCat(c);
            setTab("disc");
          }}
          className={cn("h-8 rounded-full px-3.5 text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-blue2", cat === c ? "bg-t1 text-bg" : "bg-s2 text-t2 hover:bg-s3 hover:text-t1")}
        >
          {c}
        </button>
      ))}
    </div>
  );

  const foot = (
    <div className="mt-1 grid gap-2.5 border-t border-line pt-3 md:grid-cols-2">
      <div className="flex items-center gap-3 rounded-2xl bg-s2 p-2.5">
        <Mark x={github} size={40} />
        <b className="flex-1 text-sm">GitHub</b>
        <button
          type="button"
          aria-pressed={githubOn}
          onClick={() => (toggle("GitHub") ? toast.success("GitHub connected in the demo.") : toast("GitHub disconnected"))}
          className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-blue2", githubOn ? "bg-green/15 text-green hover:bg-red/15 hover:text-red" : "bg-s3 text-t1 hover:bg-s4")}
        >
          {githubOn && <Icon name="check" size={14} />}
          {githubOn ? "Connected" : "Connect"}
        </button>
      </div>
      <button type="button" onClick={() => openModal("mcp")} className="flex items-center gap-3 rounded-2xl bg-s2 p-2.5 text-left outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2">
        <span className="grid size-10 place-items-center rounded-xl bg-s3 text-t2">
          <Icon name="plus" size={18} />
        </span>
        <b className="text-sm">Add custom connector</b>
      </button>
    </div>
  );

  let body: React.ReactNode;
  if (tab === "mine") {
    const l = all.filter((x) => on[x.id] && match(x));
    body = (
      <>
        <Section title="Connected and added" count={l.length}>
          {l.length ? <Grid items={l} /> : <Empty icon="plug" title="Nothing here yet" hint="Connect an app in Discover and it shows up here." />}
        </Section>
        {foot}
      </>
    );
  } else if (term || cat !== "All") {
    const l = all.filter(match);
    body = (
      <>
        {cats}
        <Section title={term ? "Results" : cat} count={l.length}>
          {l.length ? <Grid items={l} /> : <Empty icon="search" title="No connector matches" hint="Try another word, or add your own server below." />}
        </Section>
        {foot}
      </>
    );
  } else {
    const rest = CONNECTORS.map((x) => x.id).filter((id) => !CSTART.includes(id) && !CMOST.includes(id));
    const most = more ? [...CMOST, ...rest] : CMOST;
    body = (
      <>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {CSTRIP.map((id) => {
            const x = byId(id);
            return (
              <button key={id} type="button" onClick={() => { setQ(x.name); }} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-s2 pl-3 pr-3.5 text-[13px] font-medium outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2">
                {x.kit ? <Icon name="layers" size={16} /> : <Logo name={x.id} size={18} />}
                {x.name}
                {x.kit && <span className="flex gap-1">{x.kit.logos.map((l) => <Logo key={l} name={l} size={13} />)}</span>}
              </button>
            );
          })}
        </div>
        {cats}
        <Section title="Start here">
          <Grid items={CSTART.map(byId)} />
          <span className="px-2.5 text-xs text-t3">Connectors are shared across your booq workspace. Connecting or disconnecting one here does the same on every page. In this demo nothing is sent to a real service.</span>
        </Section>
        <Section title="Most used">
          <Grid items={most.map(byId)} />
          <button type="button" onClick={() => setMore((m) => !m)} className="mx-auto mt-1 h-9 rounded-full bg-s2 px-5 text-[13px] font-semibold outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2">
            {more ? "Show less" : "Show more"}
          </button>
        </Section>
        {foot}
      </>
    );
  }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && closeModal()}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div className="fixed inset-0 z-[150] bg-black/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            </Dialog.Overlay>
            <Dialog.Content asChild aria-describedby={undefined}>
              <motion.div
                className="fixed left-1/2 top-1/2 z-[160] flex h-[min(720px,calc(100vh-40px))] w-[min(880px,calc(100vw-24px))] flex-col rounded-3xl bg-s1 shadow-pop outline-none max-sm:top-auto max-sm:bottom-0 max-sm:h-[92vh] max-sm:w-screen max-sm:rounded-b-none"
                initial={{ opacity: 0, x: "-50%", y: "-47%", scale: 0.97 }}
                animate={{ opacity: 1, x: "-50%", y: "-50%", scale: 1 }}
                exit={{ opacity: 0, x: "-50%", y: "-47%", scale: 0.97 }}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              >
                <div className="flex flex-wrap items-center gap-3 px-5 pb-3 pt-[18px]">
                  <Dialog.Title className="flex-1 text-lg font-bold md:flex-none">Connectors</Dialog.Title>
                  <div role="tablist" aria-label="Connectors view" className="order-3 flex rounded-full bg-s2 p-1 md:order-none">
                    {([["disc", "Discover"], ["mine", "Your connectors"]] as const).map(([v, label]) => (
                      <button key={v} role="tab" aria-selected={tab === v} type="button" onClick={() => setTab(v)} className={cn("h-8 rounded-full px-4 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-blue2", tab === v ? "bg-s4 text-t1" : "text-t2 hover:text-t1")}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className="relative order-4 min-w-0 flex-1 basis-full md:order-none md:ml-auto md:basis-48 md:max-w-xs">
                    <span className="sr-only">Search connectors</span>
                    <Icon name="search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-t3" />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${all.length} connectors`} autoComplete="off" className="h-10 w-full rounded-full bg-s2 pl-10 pr-4 text-sm outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2" />
                  </label>
                  <Dialog.Close asChild>
                    <IconButton className="order-2 md:order-none" icon="close" label="Close" tone="plain" small />
                  </Dialog.Close>
                </div>
                <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-5 pt-1 [&>*]:shrink-0">{body}</div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
