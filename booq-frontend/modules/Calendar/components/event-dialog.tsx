"use client";

import { format } from "date-fns";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useEventActions } from "@/lib/api/events";
import type { CalendarEvent } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { TextArea, TextInput } from "@/components/input/text-input";
import { Field } from "@/components/label/field";
import { Modal } from "@/components/modal/modal";
import { DatePicker } from "@/components/pickers/date-picker";
import { PillButton } from "@/components/pickers/pill-button";
import { Popover } from "@/components/popover/popover";
import { Select } from "@/components/select/select";

const SLOTS = Array.from(
  { length: 96 },
  (_, i) =>
    `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`,
);

const REMINDERS = [
  { value: "none", label: "No reminder" },
  { value: "0", label: "When it starts" },
  { value: "5", label: "5 minutes before" },
  { value: "10", label: "10 minutes before" },
  { value: "15", label: "15 minutes before" },
  { value: "30", label: "30 minutes before" },
  { value: "60", label: "1 hour before" },
  { value: "120", label: "2 hours before" },
  { value: "1440", label: "1 day before" },
];

const toIso = (date: string, time: string) => new Date(`${date}T${time}:00`).toISOString();

/** Slots every quarter hour, plus the exact time of an event that was not set on one. */
const slots = (current: string) => (SLOTS.includes(current) ? SLOTS : [...SLOTS, current].sort());

/** First slot at least a few minutes from now on today, otherwise nine in the morning. */
function defaultStart(day: Date) {
  const now = new Date();
  if (format(day, "yyyy-MM-dd") !== format(now, "yyyy-MM-dd")) return "09:00";
  const next = Math.min(95, Math.ceil((now.getHours() * 60 + now.getMinutes() + 5) / 15));
  return SLOTS[next]!;
}

const plusHour = (t: string) => SLOTS[Math.min(95, SLOTS.indexOf(t) + 4)] ?? t;

/** Create an event on a day, or change or delete an existing one. Mount it fresh for each event. */
export function EventDialog({
  event,
  day,
  onClose,
}: {
  event: CalendarEvent | null;
  day: Date;
  onClose: () => void;
}) {
  const { create, update, remove } = useEventActions();
  const from = event ? new Date(event.startsAt) : null;
  const to = event ? new Date(event.endsAt) : null;
  const firstStart = from ? format(from, "HH:mm") : defaultStart(day);

  const [title, setTitle] = useState(event?.title ?? "");
  const [detail, setDetail] = useState(event?.detail ?? "");
  const [date, setDate] = useState(format(from ?? day, "yyyy-MM-dd"));
  const [start, setStart] = useState(firstStart);
  const [end, setEnd] = useState(to ? format(to, "HH:mm") : plusHour(firstStart));
  const [remind, setRemind] = useState(
    event ? (event.remindMin === null ? "none" : String(event.remindMin)) : "15",
  );
  const [sure, setSure] = useState(false);

  const endsBefore = end <= start;
  const busy = create.isPending || update.isPending || remove.isPending;
  const body = {
    title: title.trim(),
    detail: detail.trim(),
    startsAt: toIso(date, start),
    endsAt: toIso(date, end),
    remindMin: remind === "none" ? null : Number(remind),
  };
  const fail = (e: Error) => toast.error(e.message);
  const done = (msg: string) => () => {
    toast.success(msg);
    onClose();
  };

  const save = () => {
    if (!body.title || endsBefore || busy) return;
    if (event)
      update.mutate({ id: event.id, ...body }, { onSuccess: done("Event saved."), onError: fail });
    else create.mutate(body, { onSuccess: done("Event scheduled."), onError: fail });
  };

  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title={event ? "Edit event" : "New event"}
      footer={
        <>
          {event && (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() =>
                sure
                  ? remove.mutate(event.id, { onSuccess: done("Event deleted."), onError: fail })
                  : setSure(true)
              }
            >
              {sure ? "Delete for good" : "Delete"}
            </Button>
          )}
          <span className="flex-1" />
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={busy || !title.trim() || endsBefore}
            onClick={save}
          >
            {busy ? "Saving…" : event ? "Save" : "Schedule"}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field
          label="Title"
          htmlFor="event-title"
        >
          <TextInput
            id="event-title"
            autoFocus
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="For example: Shoot day, studio B"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date">
            <Popover
              trigger={
                <PillButton
                  aria-label={`Date: ${format(new Date(`${date}T00:00:00`), "d MMM yyyy")}`}
                >
                  <Icon
                    name="calendar"
                    size={14}
                  />
                  <span>{format(new Date(`${date}T00:00:00`), "EEE d MMM")}</span>
                </PillButton>
              }
            >
              {(close) => (
                <DatePicker
                  value={date}
                  clearable={false}
                  onPick={(v) => {
                    if (v) setDate(v);
                    close();
                  }}
                />
              )}
            </Popover>
          </Field>
          <Field label="Starts">
            <Select
              variant="field"
              label="Start time"
              value={start}
              options={slots(start)}
              onChange={(v) => {
                // The event keeps its length when the start moves.
                const len = Math.max(1, SLOTS.indexOf(end) - SLOTS.indexOf(start));
                setStart(v);
                if (SLOTS.includes(v) && SLOTS.includes(end))
                  setEnd(SLOTS[Math.min(95, SLOTS.indexOf(v) + len)]!);
              }}
            />
          </Field>
          <Field label="Ends">
            <Select
              variant="field"
              label="End time"
              value={end}
              options={slots(end)}
              onChange={setEnd}
            />
          </Field>
        </div>
        {endsBefore && (
          <p className="-mt-2 text-xs text-red">An event has to end after it starts.</p>
        )}
        <Field label="Reminder">
          <Select
            variant="field"
            label="Reminder"
            value={remind}
            options={
              REMINDERS.some((r) => r.value === remind)
                ? REMINDERS
                : [...REMINDERS, { value: remind, label: `${remind} minutes before` }]
            }
            onChange={setRemind}
          />
        </Field>
        <Field
          label="Details"
          htmlFor="event-detail"
        >
          <TextArea
            id="event-detail"
            rows={3}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="Where, who is joining, what to bring."
          />
        </Field>
        <p className="text-xs text-t3">
          The reminder shows up in your notifications.
          {event?.onGoogle && " This event is also on your Google Calendar."}
          {event?.taskDisplayId && event.projectDisplayId && (
            <>
              {" "}
              Linked to{" "}
              <Link
                href={`/projects/${event.projectDisplayId}/${event.taskDisplayId}`}
                className="text-blue2 underline-offset-2 hover:underline"
              >
                {event.taskDisplayId}
              </Link>
              .
            </>
          )}
        </p>
      </form>
    </Modal>
  );
}
