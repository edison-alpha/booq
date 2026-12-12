"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useJobs, useShorts, useAccounts } from "@/lib/api/hooks";
import { Icon } from "@/components/icon/icon";
import { Modal } from "@/components/modal/modal";
import { PAGES } from "@/modules/Shell/utils/constant";

export function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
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
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Search"
    >
      <Command
        label="Global search"
        className="flex flex-col gap-2"
      >
        <Command.Input
          autoFocus
          placeholder="Search posts, videos, jobs, accounts..."
          className="h-11 rounded-xl bg-s2 px-3 text-sm outline-none"
        />
        <Command.List className="max-h-80 overflow-y-auto">
          <Command.Empty className="p-4 text-center text-[13px] text-t3">No results.</Command.Empty>
          <Command.Group
            heading="Pages"
            className="text-xs text-t3 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5"
          >
            {PAGES.map(([n, href, ic]) => (
              <Command.Item
                key={href}
                value={`page ${n}`}
                onSelect={() => go(href)}
                className={item}
              >
                <Icon
                  name={ic}
                  size={16}
                />{" "}
                {n}
              </Command.Item>
            ))}
          </Command.Group>
          <Command.Group
            heading="Short"
            className="text-xs text-t3 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5"
          >
            {(shorts.data?.data ?? []).slice(0, 30).map((s) => (
              <Command.Item
                key={s.id}
                value={`short ${s.id} ${s.title}`}
                onSelect={() => go(`/shorts/${s.id}`)}
                className={item}
              >
                <Icon
                  name="film"
                  size={16}
                />{" "}
                {s.title}
                <span className="ml-auto text-xs text-t3">{s.id}</span>
              </Command.Item>
            ))}
          </Command.Group>
          <Command.Group
            heading="Jobs"
            className="text-xs text-t3 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5"
          >
            {(jobs.data?.data ?? []).slice(0, 20).map((j) => (
              <Command.Item
                key={j.id}
                value={`job ${j.id} ${j.shortTitle ?? ""}`}
                onSelect={() => go(`/jobs/${j.id}`)}
                className={item}
              >
                <Icon
                  name="jobs"
                  size={16}
                />{" "}
                {j.shortTitle ?? j.displayId}
                <span className="ml-auto text-xs text-t3">{j.displayId}</span>
              </Command.Item>
            ))}
          </Command.Group>
          <Command.Group
            heading="Akun"
            className="text-xs text-t3 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5"
          >
            {(accounts.data?.data ?? []).map((a) => (
              <Command.Item
                key={a.id}
                value={`account ${a.platform} ${a.handle}`}
                onSelect={() => go(`/accounts/${a.id}`)}
                className={item}
              >
                <Icon
                  name="link"
                  size={16}
                />{" "}
                {a.handle}
                <span className="ml-auto text-xs text-t3">{a.platform}</span>
              </Command.Item>
            ))}
          </Command.Group>
        </Command.List>
      </Command>
    </Modal>
  );
}
