"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useCreateJobSimple, useJobs, useShorts } from "@/lib/api/hooks";
import { useAccounts } from "@/lib/api/hooks";
import { JOB_TYPES, type JobType } from "@/lib/api/types";
import { useUi } from "@/lib/stores/ui-store";
import { NewShortDialog } from "@/components/pipeline/new-short-dialog";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/overlay";
import { Modals } from "./modals";
import { AskBar } from "./ask-bar";
import { ConnectorsModal } from "./connectors-modal";
import { JOB_TYPE } from "@/components/jobs/job-meta";
import type { IconName } from "@/lib/icons";
import { Select } from "@/components/ui/select";

const PAGES: [string, string, IconName][] = [
  ["Home", "/", "home"],
  ["Analytics", "/analytics", "chart"],
  ["Content Pipeline", "/pipeline", "kanban"],
  ["AI Script Studio", "/script", "script"],
  ["Channel Research", "/research", "radar"],
  ["Jobs", "/jobs", "jobs"],
  ["Composer", "/composer", "send"],
  ["Calendar", "/calendar", "calendar"],
  ["Accounts", "/accounts", "link"],
  ["Connectors", "/integrations", "plug"],
  ["Team", "/team", "users"],
  ["Workspaces", "/workspaces", "building"],
  ["Settings", "/settings", "settings"],
];

export function GlobalOverlays() {
  const { modal, openModal, closeModal } = useUi();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openModal("palette");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openModal]);

  return (
    <>
      <NewShortDialog stage={modal === "newshort" ? "Ideas" : null} onClose={closeModal} />
      <NewJobDialog open={modal === "newjob"} onClose={closeModal} />
      <AskBar />
      <Palette open={modal === "palette"} onClose={closeModal} />
      <Modals />
      <ConnectorsModal />
    </>
  );
}

function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const shorts = useShorts();
  const jobs = useJobs();
  const accounts = useAccounts();
  const go = (href: string) => {
    onClose();
    router.push(href);
  };
  const item = "mi";
  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title="Search">
      <Command label="Global search" className="flex flex-col gap-2">
        <Command.Input autoFocus placeholder="Search posts, videos, jobs, accounts..." className="h-11 rounded-xl bg-s2 px-3 text-sm outline-none" />
        <Command.List className="max-h-80 overflow-y-auto">
          <Command.Empty className="p-4 text-center text-[13px] text-t3">No results.</Command.Empty>
          <Command.Group heading="Pages" className="text-xs text-t3 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">
            {PAGES.map(([n, href, ic]) => (
              <Command.Item key={href} value={`page ${n}`} onSelect={() => go(href)} className={item}>
                <Icon name={ic} size={16} /> {n}
              </Command.Item>
            ))}
          </Command.Group>
          <Command.Group heading="Short" className="text-xs text-t3 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">
            {(shorts.data?.data ?? []).slice(0, 30).map((s) => (
              <Command.Item key={s.id} value={`short ${s.id} ${s.title}`} onSelect={() => go(`/shorts/${s.id}`)} className={item}>
                <Icon name="film" size={16} /> {s.title}
                <span className="ml-auto text-xs text-t3">{s.id}</span>
              </Command.Item>
            ))}
          </Command.Group>
          <Command.Group heading="Jobs" className="text-xs text-t3 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">
            {(jobs.data?.data ?? []).slice(0, 20).map((j) => (
              <Command.Item key={j.id} value={`job ${j.id} ${j.shortTitle ?? ""}`} onSelect={() => go(`/jobs/${j.id}`)} className={item}>
                <Icon name="jobs" size={16} /> {j.shortTitle ?? j.displayId}
                <span className="ml-auto text-xs text-t3">{j.displayId}</span>
              </Command.Item>
            ))}
          </Command.Group>
          <Command.Group heading="Akun" className="text-xs text-t3 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">
            {(accounts.data?.data ?? []).map((a) => (
              <Command.Item key={a.id} value={`account ${a.platform} ${a.handle}`} onSelect={() => go(`/accounts/${a.id}`)} className={item}>
                <Icon name="link" size={16} /> {a.handle}
                <span className="ml-auto text-xs text-t3">{a.platform}</span>
              </Command.Item>
            ))}
          </Command.Group>
        </Command.List>
      </Command>
    </Modal>
  );
}

function NewJobDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const shorts = useShorts();
  const create = useCreateJobSimple();
  const [type, setType] = useState<JobType>("create_video");
  const [shortId, setShortId] = useState("");
  const options = (shorts.data?.data ?? []).filter((s) => s.stage !== "Published");
  const field = "h-10 rounded-xl border border-transparent bg-s2 px-3 text-sm outline-none focus:border-blue2";
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="New job"
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!shortId || create.isPending}
            onClick={() =>
              create.mutate(
                { type, shortId },
                {
                  onSuccess: (j) => {
                    toast.success(`${j.displayId} queued.`);
                    onClose();
                    router.push(`/jobs/${j.id}`);
                  },
                  onError: (e) => toast.error(e.message),
                },
              )
            }
          >
            {create.isPending ? "Creating..." : "Create job"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5 text-[13px] text-t2">
          Job type
          <Select variant="field" label="Job type" value={type} onChange={setType} options={JOB_TYPES.filter((t) => ["create_video", "re_render", "voice_over", "captions", "thumbnail", "publish"].includes(t)).map((t) => ({ value: t, label: JOB_TYPE[t] }))} />
        </div>
        <div className="flex flex-col gap-1.5 text-[13px] text-t2">
          Short
          <Select variant="field" label="Short" placeholder="Choose a short" value={shortId} onChange={setShortId} options={options.map((s) => ({ value: s.id, label: `${s.displayId} · ${s.title}` }))} />
        </div>
      </div>
    </Modal>
  );
}
