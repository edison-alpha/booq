import type { AnyElysia } from "elysia";
import { z } from "zod";
import type { CalendarEvent } from "@booq/api-types";
import { invalid, notFound } from "../lib/errors.ts";
import { dropCalendarEvent, syncCalendar } from "../lib/google.ts";
import { iso, newId, noContent, parse } from "../lib/http.ts";
import { log } from "../lib/log.ts";
import { guarded, one, q, workspaceOf } from "./kit.ts";

/** A date and time, with or without an offset. Without one it is read in the workspace's own timezone. */
const When = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/, "Use a date and time like 2026-12-14T09:00.");

const EventFields = {
  title: z.string().trim().min(1, "An event needs a title.").max(200),
  detail: z.string().max(2000),
  startsAt: When,
  endsAt: When.nullable(),
  /** Minutes before the start that the reminder goes out. Null means no reminder. */
  remindMin: z.number().int().min(0).max(40_320).nullable(),
  taskId: z.string().nullable(),
};

const NewEvent = z.object({
  title: EventFields.title,
  detail: EventFields.detail.default(""),
  startsAt: EventFields.startsAt,
  endsAt: EventFields.endsAt.default(null),
  remindMin: EventFields.remindMin.default(15),
  taskId: EventFields.taskId.default(null),
});
const EventPatch = z.object(EventFields).partial();

/** The instant that a wall-clock time in `tz` stands for. */
export function zonedToDate(local: string, tz: string): Date {
  if (/(Z|[+-]\d{2}:\d{2})$/.test(local)) return new Date(local);
  const guess = Date.parse(`${local.length === 16 ? `${local}:00` : local}Z`);
  let parts: Record<string, string>;
  try {
    parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
        .formatToParts(new Date(guess))
        .map((p) => [p.type, p.value]),
    );
  } catch {
    return new Date(guess);
  }
  const shown = Date.UTC(+parts.year!, +parts.month! - 1, +parts.day!, +parts.hour!, +parts.minute!, +parts.second!);
  return new Date(guess - (shown - guess));
}

const clock = (d: Date, tz: string) => {
  try {
    return new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  } catch {
    return d.toISOString();
  }
};

type Row = {
  id: string; title: string; detail: string; starts_at: string | Date; ends_at: string | Date; remind_min: number | null;
  task_id: string | null; task_display_id: string | null; project_display_id: string | null; creator: string | null; gcal_event_id: string | null;
};

const SQL = `select e.id, e.title, e.detail, e.starts_at, e.ends_at, e.remind_min, e.task_id, e.gcal_event_id,
       t.display_id as task_display_id, p.display_id as project_display_id, u.name as creator
  from events e
  left join tasks t on t.id = e.task_id
  left join projects p on p.id = t.project_id
  left join users u on u.id = e.created_by`;

const dto = (r: Row, tz: string): CalendarEvent => ({
  id: r.id,
  title: r.title,
  detail: r.detail,
  startsAt: iso(r.starts_at),
  endsAt: iso(r.ends_at),
  startsLocal: clock(new Date(iso(r.starts_at)), tz),
  remindMin: r.remind_min,
  taskId: r.task_id,
  taskDisplayId: r.task_display_id,
  projectDisplayId: r.project_display_id,
  createdByName: r.creator,
  onGoogle: !!r.gcal_event_id,
});

/** Puts a change on the connected Google Calendar. It is optional, so a failure here never fails the booq change. */
const syncing = new Map<string, Promise<unknown>>();
const mirror = (ws: string) => {
  // One sync at a time per workspace, so two quick changes cannot both create the same Google event.
  const run = (syncing.get(ws) ?? Promise.resolve()).then(() => syncCalendar(ws)).catch((e) => log("events.google_failed", { error: String(e) }));
  syncing.set(ws, run);
};

async function ownTask(ref: string | null, ws: string): Promise<string | null> {
  if (!ref) return null;
  const [t] = await q<{ id: string }>("select id from tasks where workspace_id = $1 and (id = $2 or lower(display_id) = lower($2))", [ws, ref]);
  if (!t) throw invalid(`No task ${ref} in this workspace.`);
  return t.id;
}

function span(starts: Date, ends: Date | null): Date {
  if (Number.isNaN(starts.getTime())) throw invalid("That start time is not a real date.");
  const end = ends ?? new Date(starts.getTime() + 30 * 60_000);
  if (Number.isNaN(end.getTime())) throw invalid("That end time is not a real date.");
  if (end <= starts) throw invalid("An event has to end after it starts.");
  return end;
}

export function eventRoutes(app: AnyElysia) {
  app.get(
    "/events",
    guarded(async ({ query }, a) => {
      const v = parse(z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() }), query);
      const from = v.from ?? new Date(Date.now() - 864e5);
      const to = v.to ?? new Date(from.getTime() + 30 * 864e5);
      if (to.getTime() - from.getTime() > 366 * 864e5) throw invalid("Ask for at most a year at a time.");
      const ws = await workspaceOf(a.workspaceId);
      const rows = await q<Row>(`${SQL} where e.workspace_id = $1 and e.ends_at >= $2 and e.starts_at < $3 order by e.starts_at limit 500`, [a.workspaceId, from.toISOString(), to.toISOString()]);
      return { data: rows.map((r) => dto(r, ws.timezone)), nextCursor: null };
    }),
  );

  app.post(
    "/events",
    guarded(
      async ({ body }, a) => {
        const v = parse(NewEvent, body);
        const ws = await workspaceOf(a.workspaceId);
        const starts = zonedToDate(v.startsAt, ws.timezone);
        const ends = span(starts, v.endsAt ? zonedToDate(v.endsAt, ws.timezone) : null);
        const id = newId();
        await q(
          "insert into events (id, workspace_id, title, detail, starts_at, ends_at, remind_min, task_id, created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
          [id, a.workspaceId, v.title, v.detail, starts.toISOString(), ends.toISOString(), v.remindMin, await ownTask(v.taskId, a.workspaceId), a.user.id],
        );
        mirror(a.workspaceId);
        return dto(await one<Row>(`${SQL} where e.id = $1`, [id], "Event"), ws.timezone);
      },
      "Editor",
      "schedule an event",
    ),
  );

  app.patch(
    "/events/:id",
    guarded(
      async ({ params, body }, a) => {
        const v = parse(EventPatch, body);
        const ws = await workspaceOf(a.workspaceId);
        const [cur] = await q<{ starts_at: string | Date; ends_at: string | Date; remind_min: number | null }>(
          "select starts_at, ends_at, remind_min from events where id = $1 and workspace_id = $2",
          [params.id, a.workspaceId],
        );
        if (!cur) throw notFound("Event");
        const oldStart = new Date(iso(cur.starts_at));
        const oldLen = new Date(iso(cur.ends_at)).getTime() - oldStart.getTime();
        const starts = v.startsAt ? zonedToDate(v.startsAt, ws.timezone) : oldStart;
        // Moving only the start keeps the event as long as it was.
        const ends = span(starts, v.endsAt ? zonedToDate(v.endsAt, ws.timezone) : v.endsAt === null ? null : new Date(starts.getTime() + oldLen));
        const sets: string[] = ["starts_at = $2", "ends_at = $3"];
        const args: unknown[] = [params.id, starts.toISOString(), ends.toISOString()];
        const add = (col: string, val: unknown) => {
          args.push(val);
          sets.push(`${col} = $${args.length}`);
        };
        if (v.title !== undefined) add("title", v.title);
        if (v.detail !== undefined) add("detail", v.detail);
        if (v.remindMin !== undefined) add("remind_min", v.remindMin);
        if (v.taskId !== undefined) add("task_id", await ownTask(v.taskId, a.workspaceId));
        // A new time or a new reminder lead means the reminder is due again.
        if (v.startsAt !== undefined || v.remindMin !== undefined) sets.push("reminded_at = null");
        await q(`update events set ${sets.join(", ")} where id = $1`, args);
        mirror(a.workspaceId);
        return dto(await one<Row>(`${SQL} where e.id = $1`, [params.id], "Event"), ws.timezone);
      },
      "Editor",
      "change an event",
    ),
  );

  app.delete(
    "/events/:id",
    guarded(
      async ({ params }, a) => {
        const [e] = await q<{ gcal_event_id: string | null }>("select gcal_event_id from events where id = $1 and workspace_id = $2", [params.id, a.workspaceId]);
        if (!e) throw notFound("Event");
        await q("delete from events where id = $1", [params.id]);
        await dropCalendarEvent(a.workspaceId, e.gcal_event_id);
        return noContent();
      },
      "Editor",
      "delete an event",
    ),
  );
}

/**
 * Sends the reminder of every event whose lead time has come, once. An event that started more than an hour
 * ago (the server was down) is marked without a reminder, because it would only be noise by now.
 */
export async function runEventReminders(now = new Date()): Promise<number> {
  const rows = await q<{ id: string; workspace_id: string; title: string; detail: string; starts_at: string | Date; remind_min: number; timezone: string; task_display_id: string | null; project_display_id: string | null }>(
    `select e.id, e.workspace_id, e.title, e.detail, e.starts_at, e.remind_min, w.timezone, t.display_id as task_display_id, p.display_id as project_display_id
       from events e join workspaces w on w.id = e.workspace_id
       left join tasks t on t.id = e.task_id left join projects p on p.id = t.project_id
      where e.remind_min is not null and e.reminded_at is null and e.starts_at - (e.remind_min * interval '1 minute') <= $1`,
    [now.toISOString()],
  );
  let sent = 0;
  for (const r of rows) {
    const start = new Date(iso(r.starts_at));
    await q("update events set reminded_at = $2 where id = $1", [r.id, now.toISOString()]);
    if (now.getTime() - start.getTime() > 3_600_000) continue;
    const mins = Math.round((start.getTime() - now.getTime()) / 60_000);
    const when = mins <= 0 ? "starts now" : mins < 60 ? `starts in ${mins} min` : mins < 1440 ? `starts in ${Math.round(mins / 60)} h` : `starts in ${Math.round(mins / 1440)} d`;
    await q("insert into notifications (id, workspace_id, title, detail, kind, href) values ($1,$2,$3,$4,$5,$6)", [
      newId(), r.workspace_id, `${r.title} ${when}`, `${clock(start, r.timezone)}${r.detail ? `. ${r.detail}` : ""}`, "Events",
      r.task_display_id && r.project_display_id ? `/projects/${r.project_display_id}/${r.task_display_id}` : "/calendar",
    ]);
    sent++;
  }
  return sent;
}

export function startEventReminders() {
  const tick = () => void runEventReminders().catch((e) => log("reminders.failed", { error: String(e) }));
  setTimeout(tick, 10_000);
  setInterval(tick, 60_000);
}
