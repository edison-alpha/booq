"use client";

import { format } from "date-fns";
import type { CalendarEvent } from "@/lib/api/types";
import { Icon } from "@/components/icon/icon";

/** An event made in booq. A click opens it for editing. */
export function EventChip({
  event,
  onOpen,
}: {
  event: CalendarEvent;
  onOpen: (e: CalendarEvent) => void;
}) {
  const time = format(new Date(event.startsAt), "HH:mm");
  return (
    <button
      type="button"
      title={`${time} · ${event.title}`}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(event);
      }}
      className="flex w-full items-center gap-1 truncate rounded-md bg-s3 px-1.5 py-0.5 text-left text-[11px] font-medium text-t1 outline-none ring-1 ring-inset ring-blue/40 hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2"
    >
      <Icon
        name="calendar"
        size={11}
        className="shrink-0 text-blue2"
      />
      <span className="truncate">
        {time} {event.title}
      </span>
    </button>
  );
}
