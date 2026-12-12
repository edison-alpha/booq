"use client";

import * as Popover from "@radix-ui/react-popover";
import { useRouter } from "next/navigation";
import { useMarkRead, useNotifications } from "@/lib/api/resources";
import { cn } from "@/lib/cn";
import { relative } from "@/lib/job-meta";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";

export function Notifications() {
  const q = useNotifications();
  const read = useMarkRead();
  const router = useRouter();
  const unread = q.data?.data.some((n) => n.unread) ?? false;
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          aria-label={unread ? "Notifications, unread" : "Notifications"}
          className="relative grid size-10 place-items-center rounded-full bg-s1 outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <Icon
            name="bell"
            size={18}
          />
          {unread && <i className="absolute right-2.5 top-2.5 size-2 rounded-full bg-blue" />}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-[80] w-[360px] max-w-[92vw] dd"
        >
          <div className="flex items-center px-2.5 py-2">
            <b className="flex-1">Notifications</b>
            <Button
              size="sm"
              variant="quiet"
              disabled={!unread}
              onClick={() => read.mutate()}
            >
              Mark all read
            </Button>
          </div>
          <ul className="flex max-h-96 flex-col overflow-y-auto">
            {(q.data?.data ?? []).map((n) => (
              <li key={n.id}>
                <Popover.Close asChild>
                  <button
                    onClick={() => router.push(n.href)}
                    className="flex w-full items-start gap-2.5 rounded-xl p-2.5 text-left hover:bg-s4"
                  >
                    <i
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        n.unread ? "bg-blue" : "bg-transparent",
                      )}
                    />
                    <span className="flex flex-1 flex-col">
                      <b className="text-[13px]">{n.title}</b>
                      <span className="text-xs text-t2">{n.detail}</span>
                    </span>
                    <span className="text-xs text-t3">{relative(n.at)}</span>
                  </button>
                </Popover.Close>
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
