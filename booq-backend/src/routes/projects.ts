import type { AnyElysia } from "elysia";
import { z } from "zod";
import { PLATFORMS, STATUS_GROUPS, TASK_PRIORITIES, type MemberActivity, type Project, type ProjectDoc, type ProjectFile, type StatusGroup, type TaskStatusDef, type Task, type TaskAttachment, type TaskComment, type TaskDetail, type TaskPublication, type VideoReview } from "@booq/api-types";
import { withAi } from "../lib/ai/choice.ts";
import { invalid, notFound } from "../lib/errors.ts";
import { iso, newId, noContent, parse } from "../lib/http.ts";
import { reviewVideo } from "../lib/review.ts";
import { publicFileUrl } from "../lib/publish.ts";
import { mimeOf, saveFile, sizeLabel } from "../lib/storage.ts";
import { guarded, json, one, q } from "./kit.ts";
import { log } from "../lib/log.ts";

const KIND_BY_EXT: Record<string, string> = {
  mp4: "Video", mov: "Video", webm: "Video", mp3: "Audio", wav: "Audio", m4a: "Audio",
  png: "Image", jpg: "Image", jpeg: "Image", webp: "Image", gif: "Image",
};

const Color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #3b82f6.");
const Date10 = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-31.");

const TaskFields = {
  title: z.string().trim().min(1, "A task needs a title.").max(200),
  description: z.string().max(10_000),
  status: z.string().trim().min(1).max(60),
  priority: z.enum(TASK_PRIORITIES),
  assigneeId: z.string().nullable(),
  assigneeIds: z.array(z.string()).max(20),
  dueDate: Date10.nullable(),
  labels: z.array(z.string().trim().min(1).max(30)).max(10),
  topic: z.string().trim().max(40),
  publications: z.array(z.object({ platform: z.enum(PLATFORMS), state: z.enum(["planned", "published"]), url: z.string().trim().max(500).default(""), at: z.string().nullable().optional() })).max(PLATFORMS.length),
};

const normPlatforms = (list: z.infer<typeof TaskFields.publications>, before: TaskPublication[] = []): TaskPublication[] => {
  const seen = new Set<string>();
  return list.filter((p) => !seen.has(p.platform) && seen.add(p.platform)).map((p) => ({
    platform: p.platform, state: p.state, url: p.url,
    // The time it went live is kept when it was already live; a first publish takes the given time or now.
    at: p.state === "published" ? (before.find((b) => b.platform === p.platform && b.state === "published")?.at ?? p.at ?? new Date().toISOString()) : null,
  }));
};

type TaskRow = {
  id: string; display_id: string; project_id: string; project_name: string; project_display_id: string; title: string; description: string; status: string; status_name: string | null; status_color: string | null; status_icon: string | null; status_group: StatusGroup | null; priority: Task["priority"];
  assignee_id: string | null; assignee_name: string | null; assignees: { id: string; name: string }[] | string | null; due_date: string | Date | null; labels: string[]; topic: string; publications: TaskPublication[] | string | null; position: number; created_at: string | Date; updated_at: string | Date; completed_at: string | Date | null;
  attachments: number; comments: number;
  files: { id: string; name: string; kind: string; mime: string | null; size_label: string; storage_key: string }[] | string | null;
};

const day = (d: string | Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : null);

const TASK_SQL = `
  select t.id, t.display_id, t.project_id, p.name as project_name, p.display_id as project_display_id, t.title, t.description, t.status, s.name as status_name, s.color as status_color, s.icon as status_icon, s.grp as status_group, t.priority, t.assignee_id, m.name as assignee_name,
         t.due_date, t.labels, t.topic, t.publications, t.position, t.created_at, t.updated_at, t.completed_at,
         (select coalesce(json_agg(json_build_object('id', am.id, 'name', am.name) order by ta.at, am.name), '[]'::json) from task_assignees ta join members am on am.id = ta.member_id where ta.task_id = t.id) as assignees,
         (select count(*)::int from task_assets x where x.task_id = t.id) as attachments,
         (select coalesce(json_agg(f order by f.at), '[]'::json) from (select a.id, a.name, a.kind, a.mime, a.size_label, a.storage_key, x.created_at as at from task_assets x join assets a on a.id = x.asset_id where x.task_id = t.id and a.storage_key is not null order by x.created_at limit 12) f) as files,
         (select count(*)::int from task_comments c where c.task_id = t.id) as comments
    from tasks t join projects p on p.id = t.project_id left join members m on m.id = t.assignee_id
    left join task_statuses s on s.project_id = t.project_id and s.key = t.status`;

const taskDto = (r: TaskRow): Task => ({
  id: r.id, displayId: r.display_id, projectId: r.project_id, projectName: r.project_name, projectDisplayId: r.project_display_id, title: r.title, description: r.description, status: r.status, statusName: r.status_name ?? r.status, statusColor: r.status_color ?? "#6b7280", statusIcon: r.status_icon ?? "", statusGroup: r.status_group ?? "active", priority: r.priority,
  assigneeId: r.assignee_id, assigneeName: r.assignee_name, assignees: typeof r.assignees === "string" ? JSON.parse(r.assignees) : (r.assignees ?? []), dueDate: day(r.due_date), labels: r.labels ?? [], topic: r.topic ?? "", publications: typeof r.publications === "string" ? JSON.parse(r.publications) : (r.publications ?? []), position: Number(r.position),
  attachments: r.attachments,
  files: (typeof r.files === "string" ? (JSON.parse(r.files) as Exclude<TaskRow["files"], string | null>) : (r.files ?? [])).map((f) => ({ assetId: f.id, name: f.name, kind: f.kind, mime: f.mime, sizeLabel: f.size_label, url: publicFileUrl(f.storage_key, 3600) })),
  comments: r.comments, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at), completedAt: r.completed_at ? iso(r.completed_at) : null,
});

async function taskRow(id: string, workspaceId: string): Promise<TaskRow> {
  return one<TaskRow>(`${TASK_SQL} where (t.id = $1 or lower(t.display_id) = lower($1)) and t.workspace_id = $2`, [id, workspaceId], "Task");
}

const projectDto = (r: Record<string, unknown>, statuses: TaskStatusDef[] = []): Project => ({
  id: r.id as string, displayId: r.display_id as string, name: r.name as string, description: r.description as string, color: r.color as string, status: r.status as Project["status"],
  tasks: Number(r.tasks ?? 0), done: Number(r.done ?? 0), statuses, spaceId: (r.space_id as string | null) ?? null, folderId: (r.folder_id as string | null) ?? null, icon: (r.icon as string | null) ?? "", createdAt: iso(r.created_at as string),
});

const PROJECT_SQL = `
  select p.*, (select count(*)::int from tasks t where t.project_id = p.id) as tasks,
         (select count(*)::int from tasks t where t.project_id = p.id and exists (select 1 from task_statuses s where s.project_id = t.project_id and s.key = t.status and s.grp in ('done','complete'))) as done
    from projects p`;

const GROUP_ORDER = (g: string) => STATUS_GROUPS.indexOf(g as StatusGroup);

const DEFAULT_STATUSES: [string, string, string, StatusGroup][] = [
  ["backlog", "Backlog", "#9ca3af", "backlog"],
  ["todo", "To do", "#6b7280", "active"],
  ["in_progress", "In progress", "#f59e0b", "active"],
  ["review", "In review", "#8b5cf6", "active"],
  ["done", "Done", "#22c55e", "done"],
  ["complete", "Complete", "#16a34a", "complete"],
];

async function seedStatuses(projectId: string) {
  for (const [i, [key, name, color, grp]] of DEFAULT_STATUSES.entries())
    await q("insert into task_statuses (id, project_id, key, name, color, grp, position) values ($1,$2,$3,$4,$5,$6,$7)", [newId(), projectId, key, name, color, grp, i + 1]);
}

const statusDto = (r: { id: string; key: string; name: string; color: string; icon: string; grp: string; position: number }): TaskStatusDef => ({ id: r.id, key: r.key, name: r.name, color: r.color, icon: r.icon ?? "", group: r.grp as StatusGroup, position: Number(r.position) });

/** The statuses of a project, in board order: by group, then by position. */
async function statusesOf(projectId: string): Promise<TaskStatusDef[]> {
  const rows = await q<{ id: string; key: string; name: string; color: string; icon: string; grp: string; position: number }>("select id, key, name, color, icon, grp, position from task_statuses where project_id = $1", [projectId]);
  return rows.map(statusDto).sort((a, b) => GROUP_ORDER(a.group) - GROUP_ORDER(b.group) || a.position - b.position);
}

/** Matches a status by key or by name, ignoring case. With no input it gives the first active status, where new work starts. */
async function resolveStatus(projectId: string, input?: string | null): Promise<TaskStatusDef> {
  const all = await statusesOf(projectId);
  const want = (input ?? "").trim().toLowerCase();
  const hit = want ? all.find((s) => s.key === want || s.name.toLowerCase() === want || s.id === input) : (all.find((s) => s.group === "active") ?? all[0]);
  if (!hit) throw invalid(want ? `This project has no status "${input}". Its statuses are: ${all.map((s) => s.name).join(", ")}.` : "This project has no statuses.");
  return hit;
}

const finished = (g: string) => g === "done" || g === "complete";

async function projectsOut(rows: Record<string, unknown>[]): Promise<Project[]> {
  const out: Project[] = [];
  for (const r of rows) out.push(projectDto(r, await statusesOf(r.id as string)));
  return out;
}

async function nextId(table: "projects" | "tasks", prefix: string, workspaceId: string) {
  const [r] = await q<{ n: number }>(`select coalesce(max(substring(display_id from '[0-9]+$')::int), 0) + 1 as n from ${table} where workspace_id = $1`, [workspaceId]);
  return `${prefix}-${r!.n}`;
}

/** An assignee must be a member of this workspace. */
async function checkAssignee(id: string | null | undefined, workspaceId: string) {
  if (!id) return;
  const [m] = await q("select 1 from members where id = $1 and workspace_id = $2", [id, workspaceId]);
  if (!m) throw invalid("That person is not a member of this workspace.");
}

/** Makes the assignee rows match `ids`, keeping the order they were given in. */
async function syncAssignees(taskId: string, ids: string[]) {
  const unique = [...new Set(ids)];
  await q("delete from task_assignees where task_id = $1", [taskId]);
  for (const [i, m] of unique.entries())
    await q("insert into task_assignees (task_id, member_id, at) values ($1,$2, now() + ($3 || ' milliseconds')::interval)", [taskId, m, String(i)]);
}

async function attachmentsOf(taskId: string): Promise<TaskAttachment[]> {
  const rows = await q<{ id: string; name: string; kind: string; size_label: string; mime: string | null; duration: string | null; created_at: string | Date; storage_key: string | null; review: VideoReview | null; review_id: string | null; review_at: string | Date | null }>(
    `select a.id, a.name, a.kind, a.size_label, a.mime, a.duration, x.created_at, a.storage_key,
            (select r.result from video_reviews r where r.task_id = x.task_id and r.asset_id = a.id order by r.created_at desc limit 1) as review,
            (select r.id from video_reviews r where r.task_id = x.task_id and r.asset_id = a.id order by r.created_at desc limit 1) as review_id,
            (select r.created_at from video_reviews r where r.task_id = x.task_id and r.asset_id = a.id order by r.created_at desc limit 1) as review_at
       from task_assets x join assets a on a.id = x.asset_id where x.task_id = $1 order by x.created_at`,
    [taskId],
  );
  return rows.map((r) => ({
    assetId: r.id, name: r.name, kind: r.kind, sizeLabel: r.size_label, mime: r.mime, duration: r.duration, addedAt: iso(r.created_at), stored: Boolean(r.storage_key), url: r.storage_key ? publicFileUrl(r.storage_key, 3600) : null,
    review: r.review ? { ...r.review, id: r.review_id ?? undefined, at: r.review_at ? iso(r.review_at) : undefined } : null,
  }));
}

async function commentsOf(taskId: string): Promise<TaskComment[]> {
  const rows = await q<{ id: string; author_name: string; body: string; created_at: string | Date }>("select id, author_name, body, created_at from task_comments where task_id = $1 order by created_at", [taskId]);
  return rows.map((c) => ({ id: c.id, author: c.author_name, body: c.body, at: iso(c.created_at) }));
}

export async function taskDetail(id: string, workspaceId: string): Promise<TaskDetail> {
  const r = await taskRow(id, workspaceId);
  return { ...taskDto(r), commentList: await commentsOf(r.id), attachmentList: await attachmentsOf(r.id) };
}

/** What the AI may read about a workspace's projects and tasks: a compact, real summary. */
export async function projectSnapshot(workspaceId: string): Promise<string> {
  const projects = await q<Record<string, unknown>>(`${PROJECT_SQL} where p.workspace_id = $1 and p.status = 'active' order by p.created_at limit 30`, [workspaceId]);
  const open = await q<TaskRow>(`${TASK_SQL} where t.workspace_id = $1 and coalesce(s.grp, 'active') not in ('done','complete') order by t.due_date nulls last, t.updated_at desc limit 40`, [workspaceId]);
  return [
    projects.length ? `Projects: ${projects.map((p) => `${p.display_id} "${p.name}" (${p.done}/${p.tasks} done)`).join("; ")}` : "No projects yet.",
    open.length ? `Open tasks: ${open.map((t) => `${t.display_id} "${t.title}" [${t.status_name ?? t.status}, ${t.priority}${t.assignee_name ? `, ${t.assignee_name}` : ""}${t.due_date ? `, due ${day(t.due_date)}` : ""}] in ${t.project_name}`).join("; ")}` : "No open tasks.",
  ].join("\n");
}


const NewTask = z.object({
  projectId: z.string(),
  ...TaskFields,
  description: TaskFields.description.default(""),
  status: TaskFields.status.optional(),
  priority: TaskFields.priority.default("medium"),
  assigneeId: TaskFields.assigneeId.default(null),
  assigneeIds: TaskFields.assigneeIds.optional(),
  dueDate: TaskFields.dueDate.default(null),
  labels: TaskFields.labels.default([]),
  topic: TaskFields.topic.default(""),
  publications: TaskFields.publications.default([]),
});

const TaskPatch = z.object({ projectId: z.string().optional(), position: z.number().optional() }).extend(Object.fromEntries(Object.entries(TaskFields).map(([k, s]) => [k, (s as z.ZodType).optional()])));

export async function createTask(workspaceId: string, userId: string, v: z.infer<typeof NewTask>): Promise<Task> {
  await one("select id from projects where id = $1 and workspace_id = $2", [v.projectId, workspaceId], "Project");
  const people = v.assigneeIds ?? (v.assigneeId ? [v.assigneeId] : []);
  for (const m of people) await checkAssignee(m, workspaceId);
  const st = await resolveStatus(v.projectId, v.status);
  const id = newId();
  const [pos] = await q<{ p: number }>("select coalesce(max(position), 0) + 1 as p from tasks where project_id = $1 and status = $2", [v.projectId, st.key]);
  await q(
    `insert into tasks (id, workspace_id, project_id, display_id, title, description, status, priority, assignee_id, due_date, labels, position, completed_at, created_by, topic, publications)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15,$16::jsonb)`,
    [id, workspaceId, v.projectId, await nextId("tasks", "T", workspaceId), v.title, v.description, st.key, v.priority, people[0] ?? null, v.dueDate, json(v.labels), pos!.p, finished(st.group) ? new Date().toISOString() : null, userId, v.topic, json(normPlatforms(v.publications))],
  );
  await syncAssignees(id, people);
  return taskDto(await taskRow(id, workspaceId));
}

export async function updateTask(workspaceId: string, id: string, v: z.infer<typeof TaskPatch>): Promise<Task> {
  const cur = await taskRow(id, workspaceId);
  const f = v as Record<string, any>;
  if (f.projectId) await one("select id from projects where id = $1 and workspace_id = $2", [f.projectId, workspaceId], "Project");
  let people: string[] | null = null;
  if (f.assigneeIds !== undefined) people = f.assigneeIds;
  else if ("assigneeId" in f) people = f.assigneeId ? [f.assigneeId] : [];
  if (people) {
    for (const m of people) await checkAssignee(m, workspaceId);
    f.assigneeId = people[0] ?? null;
  }
  const targetProject = f.projectId ?? cur.project_id;
  let group: StatusGroup | null = null;
  if (f.status !== undefined || (f.projectId && f.projectId !== cur.project_id)) {
    // A status belongs to one project, so a task moved to another project keeps its status by key or restarts at the first active one.
    const st = await resolveStatus(targetProject, f.status ?? (await statusesOf(targetProject)).find((x) => x.key === cur.status)?.key ?? null);
    f.status = st.key;
    group = st.group;
  }
  const sets: string[] = [];
  const vals: unknown[] = [id];
  const add = (col: string, val: unknown, cast = "") => {
    vals.push(val);
    sets.push(`${col} = $${vals.length}${cast}`);
  };
  for (const [k, col] of [["title", "title"], ["description", "description"], ["status", "status"], ["priority", "priority"], ["assigneeId", "assignee_id"], ["dueDate", "due_date"], ["projectId", "project_id"], ["position", "position"]] as const)
    if (k in f && f[k] !== undefined) add(col, f[k]);
  if (f.dueDate !== undefined) add("due_alert", "");
  if (f.labels) add("labels", json(f.labels), "::jsonb");
  if (f.topic !== undefined) add("topic", f.topic);
  if (f.publications) add("publications", json(normPlatforms(f.publications, typeof cur.publications === "string" ? JSON.parse(cur.publications) : (cur.publications ?? []))), "::jsonb");
  if (f.status && group && f.status !== cur.status) sets.push(finished(group) ? "completed_at = now()" : "completed_at = null");
  if (sets.length) await q(`update tasks set ${sets.join(", ")}, updated_at = now() where id = $1`, vals);
  if (people) await syncAssignees(id, people);
  return taskDto(await taskRow(id, workspaceId));
}

const runs = new Map<string, { state: "running" | "done" | "failed"; error?: string }>();

export async function reviewAttachment(workspaceId: string, taskId: string, assetId: string, ai?: string): Promise<VideoReview> {
  const t = await taskRow(taskId, workspaceId);
  const [asset] = await q<{ id: string; name: string; kind: string; storage_key: string | null }>(
    "select a.id, a.name, a.kind, a.storage_key from assets a join task_assets x on x.asset_id = a.id where x.task_id = $1 and a.id = $2",
    [taskId, assetId],
  );
  if (!asset) throw notFound("Attachment");
  if (asset.kind !== "Video" || !asset.storage_key) throw invalid("Only an uploaded video can be reviewed.");
  const review = await withAi(ai, () => reviewVideo({ workspaceId }, asset.storage_key!, { title: `${t.title} (${asset.name})`, targetSec: null, notes: t.description }));
  const id = newId();
  await q("insert into video_reviews (id, workspace_id, task_id, asset_id, result) values ($1,$2,$3,$4,$5::jsonb)", [id, workspaceId, taskId, asset.id, json(review)]);
  await q("insert into task_comments (id, task_id, author_id, author_name, body) values ($1,$2,null,'booq review',$3)", [newId(), taskId, `Review of ${asset.name}: ${review.score}/100, ${review.verdict}. ${review.summary}`]);
  return { ...review, id, at: new Date().toISOString() };
}

/** Stores an uploaded file as an asset and returns its id. */
export async function storeUpload(workspaceId: string, userId: string, file: File): Promise<string> {
  const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
  if (file.size > 200 * 1024 * 1024) throw invalid("Files can be up to 200 MB.");
  const saved = await saveFile(await file.arrayBuffer(), ext);
  const assetId = newId();
  await q(
    "insert into assets (id, workspace_id, name, kind, size_label, meta, folder, storage_key, mime, size_bytes, created_by) values ($1,$2,$3,$4,$5,'Task attachment','Task attachments',$6,$7,$8,$9)",
    [assetId, workspaceId, file.name, KIND_BY_EXT[ext] ?? "Brand", sizeLabel(saved.size), saved.key, file.type || mimeOf(ext), saved.size, userId],
  );
  return assetId;
}

/** Links a stored file to a task and returns the task's attachments. */
export async function attachFile(workspaceId: string, userId: string, taskId: string, file: File) {
  await taskRow(taskId, workspaceId);
  const assetId = await storeUpload(workspaceId, userId, file);
  await q("insert into task_assets (task_id, asset_id) values ($1,$2) on conflict do nothing", [taskId, assetId]);
  await q("update tasks set updated_at = now() where id = $1", [taskId]);
  return attachmentsOf(taskId);
}

/** A project by display id (P-1), id or name. */
async function findProject(workspaceId: string, ref: string) {
  const [p] = await q<{ id: string; name: string }>("select id, name from projects where workspace_id = $1 and status = 'active' and (id = $2 or lower(display_id) = lower($2) or lower(name) = lower($2)) limit 1", [workspaceId, ref.trim()]);
  return p ?? null;
}

/** A member by id, email or name, or the caller when the ref is "me". */
async function findMember(workspaceId: string, ref: string, userId: string) {
  const r = ref.trim().toLowerCase();
  const [m] = await q<{ id: string; name: string }>(
    r === "me" ? "select id, name from members where workspace_id = $1 and user_id = $2" : "select id, name from members where workspace_id = $1 and (id = $2 or lower(email) = $2 or lower(name) = $2) limit 1",
    [workspaceId, r === "me" ? userId : r],
  );
  return m ?? null;
}

const taskLine = (t: Task) => ({ id: t.displayId, title: t.title, topic: t.topic, tags: t.labels, publishedOn: t.publications.filter((p) => p.state === "published").map((p) => p.platform), project: t.projectName, status: t.status, priority: t.priority, assignee: t.assigneeName, due: t.dueDate, attachments: t.attachments, comments: t.comments });
const byRef = async (ws: string, ref: string) => {
  const [r] = await q<{ id: string }>("select id from tasks where workspace_id = $1 and (id = $2 or lower(display_id) = lower($2))", [ws, ref.trim()]);
  return r?.id ?? null;
};

export const PM_TOOLS = [
  { name: "list_projects", description: "List the projects of this workspace with how many tasks are done.", input_schema: { type: "object", properties: {} } },
  {
    name: "list_tasks",
    description: "List tasks. Filter by project (name or id like P-1), status (a status name of the project such as Backlog, To do, In progress, In review, Done, Complete; list_projects shows each project's statuses), assignee (a name, an email or \"me\") or a word in the title.",
    input_schema: { type: "object", properties: { project: { type: "string" }, status: { type: "string" }, assignee: { type: "string" }, q: { type: "string" } } },
  },
  { name: "get_task", description: "Read one task by id such as T-12: description, comments and attachments, including the latest AI review of each attached video.", input_schema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  {
    name: "create_task",
    description: "Create a task in a project. It is saved at once, so only do it when the user asked for it or agreed to it.",
    input_schema: {
      type: "object",
      properties: { project: { type: "string", description: "Project name or id like P-1." }, title: { type: "string" }, description: { type: "string" }, status: { type: "string" }, priority: { type: "string", description: "low, medium, high or urgent" }, assignee: { type: "string", description: "Member name, email or \"me\"." }, due_date: { type: "string", description: "YYYY-MM-DD" }, topic: { type: "string", description: "Groups related tasks, for example a series." }, labels: { type: "array", items: { type: "string" }, description: "Tags." } },
      required: ["project", "title"],
    },
  },
  {
    name: "update_task",
    description: "Change a task: status, priority, assignee, due date, title or description. Saved at once.",
    input_schema: { type: "object", properties: { id: { type: "string" }, title: { type: "string" }, description: { type: "string" }, status: { type: "string" }, priority: { type: "string" }, assignee: { type: "string", description: "Member name, email, \"me\" or \"none\"." }, due_date: { type: "string", description: "YYYY-MM-DD or \"none\"" }, topic: { type: "string" }, labels: { type: "array", items: { type: "string" } }, published_on: { type: "array", items: { type: "string" }, description: "Platforms the content is now live on: TikTok, Instagram, YouTube, Facebook, Threads or X." } }, required: ["id"] },
  },
  { name: "comment_task", description: "Add a comment to a task.", input_schema: { type: "object", properties: { id: { type: "string" }, body: { type: "string" } }, required: ["id", "body"] } },
  {
    name: "review_attachment",
    description: "Have booq's AI watch a video attached to a task and list what is weak and how to fix it. Use the attachment's file name.",
    input_schema: { type: "object", properties: { id: { type: "string" }, file: { type: "string", description: "Attachment file name." } }, required: ["id", "file"] },
  },
] as const;

/** Runs one project tool for the Agent. Returns null when the name is not a project tool. */
export async function runPmTool(workspaceId: string, user: { id: string; name: string }, name: string, input: Record<string, any>): Promise<{ text: string; detail: string } | null> {
  const fail = (m: string) => ({ text: m, detail: m });
  if (name === "list_projects") {
    const rows = await q(`${PROJECT_SQL} where p.workspace_id = $1 and p.status = 'active' order by p.created_at`, [workspaceId]);
    return { text: json((await projectsOut(rows)).map((p) => ({ id: p.displayId, name: p.name, tasks: p.tasks, done: p.done, statuses: p.statuses.map((x) => `${x.name} (${x.group})`) }))), detail: `${rows.length} projects` };
  }
  if (name === "list_tasks") {
    let project: string | null = null;
    if (input.project) {
      const p = await findProject(workspaceId, String(input.project));
      if (!p) return fail("No project with that name or id.");
      project = p.id;
    }
    let assignee: string | null = null;
    if (input.assignee) {
      const m = await findMember(workspaceId, String(input.assignee), user.id);
      if (!m) return fail("No member with that name or email.");
      assignee = m.id;
    }
    const status = input.status ? String(input.status).trim().toLowerCase() : null;
    const rows = await q<TaskRow>(
      `${TASK_SQL} where t.workspace_id = $1 and ($2::text is null or t.project_id = $2) and ($3::text is null or t.status = $3 or lower(s.name) = $3) and ($4::text is null or t.assignee_id = $4 or exists (select 1 from task_assignees xa where xa.task_id = t.id and xa.member_id = $4)) and ($5::text is null or t.title ilike '%' || $5 || '%') order by t.due_date nulls last, t.updated_at desc limit 60`,
      [workspaceId, project, status, assignee, input.q ? String(input.q) : null],
    );
    return { text: json(rows.map((r) => taskLine(taskDto(r)))), detail: `${rows.length} tasks` };
  }
  if (name === "get_task") {
    const id = await byRef(workspaceId, String(input.id ?? ""));
    if (!id) return fail("No task with that id.");
    const d = await taskDetail(id, workspaceId);
    return {
      text: json({ ...taskLine(d), description: d.description, comments: d.commentList.map((c) => `${c.author}: ${c.body}`), attachments: d.attachmentList.map((a) => ({ file: a.name, kind: a.kind, review: a.review ? { score: a.review.score, verdict: a.review.verdict, summary: a.review.summary, issues: a.review.issues.map((i) => `[${i.severity}] ${i.area}${i.atSec !== null ? ` at ${i.atSec}s` : ""}: ${i.problem} Fix: ${i.fix}`), revisionBrief: a.review.revisionBrief } : null })) }),
      detail: d.displayId,
    };
  }
  if (name === "create_task") {
    const p = await findProject(workspaceId, String(input.project ?? ""));
    if (!p) return fail("No project with that name or id. Call list_projects first.");
    let assigneeId: string | null = null;
    if (input.assignee) {
      const m = await findMember(workspaceId, String(input.assignee), user.id);
      if (!m) return fail("No member with that name or email.");
      assigneeId = m.id;
    }
    const v = NewTask.safeParse({ projectId: p.id, title: input.title, description: input.description ?? "", status: input.status, priority: input.priority ?? "medium", assigneeId, dueDate: input.due_date ?? null, topic: input.topic ?? "", labels: input.labels ?? [] });
    if (!v.success) return fail(v.error.issues[0]?.message ?? "Invalid task.");
    const t = await createTask(workspaceId, user.id, v.data);
    return { text: `Created ${t.displayId} "${t.title}" in ${t.projectName}.`, detail: `created ${t.displayId}` };
  }
  if (name === "update_task") {
    const id = await byRef(workspaceId, String(input.id ?? ""));
    if (!id) return fail("No task with that id.");
    const patch: Record<string, unknown> = {};
    for (const k of ["title", "description", "status", "priority", "topic", "labels"]) if (input[k] !== undefined) patch[k] = input[k];
    if (Array.isArray(input.published_on)) {
      const cur = await taskRow(id, workspaceId);
      const have: TaskPublication[] = typeof cur.publications === "string" ? JSON.parse(cur.publications) : (cur.publications ?? []);
      const live = input.published_on.map((p: unknown) => PLATFORMS.find((x) => x.toLowerCase() === String(p).toLowerCase())).filter(Boolean) as TaskPublication["platform"][];
      const keep = have.filter((h) => !live.includes(h.platform));
      patch.publications = [...keep, ...live.map((platform) => ({ platform, state: "published" as const, url: have.find((h) => h.platform === platform)?.url ?? "" }))];
    }
    if (input.due_date !== undefined) patch.dueDate = input.due_date === "none" ? null : input.due_date;
    if (input.assignee !== undefined) {
      if (input.assignee === "none") patch.assigneeId = null;
      else {
        const m = await findMember(workspaceId, String(input.assignee), user.id);
        if (!m) return fail("No member with that name or email.");
        patch.assigneeId = m.id;
      }
    }
    const v = TaskPatch.safeParse(patch);
    if (!v.success) return fail(v.error.issues[0]?.message ?? "Invalid change.");
    const t = await updateTask(workspaceId, id, v.data);
    return { text: `Updated ${t.displayId}: ${t.statusName}, ${t.priority}${t.assigneeName ? `, ${t.assigneeName}` : ""}${t.dueDate ? `, due ${t.dueDate}` : ""}.`, detail: `updated ${t.displayId}` };
  }
  if (name === "comment_task") {
    const id = await byRef(workspaceId, String(input.id ?? ""));
    if (!id) return fail("No task with that id.");
    const body = String(input.body ?? "").trim().slice(0, 5000);
    if (!body) return fail("The comment is empty.");
    await q("insert into task_comments (id, task_id, author_id, author_name, body) values ($1,$2,$3,$4,$5)", [newId(), id, user.id, `${user.name} (Agent)`, body]);
    return { text: "Comment added.", detail: "commented" };
  }
  if (name === "review_attachment") {
    const id = await byRef(workspaceId, String(input.id ?? ""));
    if (!id) return fail("No task with that id.");
    const [a] = await q<{ id: string }>("select a.id from assets a join task_assets x on x.asset_id = a.id where x.task_id = $1 and lower(a.name) = lower($2) limit 1", [id, String(input.file ?? "")]);
    if (!a) return fail("That task has no attachment with that file name.");
    const r = await reviewAttachment(workspaceId, id, a.id);
    return { text: json({ score: r.score, verdict: r.verdict, summary: r.summary, issues: r.issues, revisionBrief: r.revisionBrief }), detail: `${r.score}/100 ${r.verdict}` };
  }
  return null;
}

/** A list sits in a space, and optionally in a folder of that space. Both must belong to this workspace. */
export async function placement(workspaceId: string, spaceId?: string | null, folderId?: string | null): Promise<{ spaceId: string | null; folderId: string | null }> {
  if (folderId) {
    const [f] = await q<{ space_id: string }>("select space_id from folders where id = $1 and workspace_id = $2", [folderId, workspaceId]);
    if (!f) throw notFound("Folder");
    if (spaceId && spaceId !== f.space_id) throw invalid("That folder is in another space.");
    return { spaceId: f.space_id, folderId };
  }
  if (spaceId) await one("select id from spaces where id = $1 and workspace_id = $2", [spaceId, workspaceId], "Space");
  return { spaceId: spaceId ?? null, folderId: null };
}

export function projectRoutes(app: AnyElysia) {
  /* ---------- projects ---------- */
  app.get("/projects", guarded(async (_c, a) => ({ data: await projectsOut(await q(`${PROJECT_SQL} where p.workspace_id = $1 order by p.created_at`, [a.workspaceId])), nextCursor: null })));

  app.post(
    "/projects",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ name: z.string().trim().min(1, "A project needs a name.").max(120), description: z.string().max(5000).default(""), color: Color.default("#3b82f6"), spaceId: z.string().nullable().optional(), folderId: z.string().nullable().optional(), icon: z.string().max(30).default("") }), body);
        const place = await placement(a.workspaceId, v.spaceId, v.folderId);
        const id = newId();
        await q("insert into projects (id, workspace_id, display_id, name, description, color, created_by, space_id, folder_id, icon) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)", [id, a.workspaceId, await nextId("projects", "P", a.workspaceId), v.name, v.description, v.color, a.user.id, place.spaceId, place.folderId, v.icon]);
        await seedStatuses(id);
        return (await projectsOut([await one(`${PROJECT_SQL} where p.id = $1`, [id], "Project")]))[0]!;
      },
      "Editor",
      "create projects",
    ),
  );

  app.patch(
    "/projects/:id",
    guarded(
      async ({ params, body }, a) => {
        await one("select id from projects where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Project");
        const v = parse(z.object({ name: z.string().trim().min(1).max(120).optional(), description: z.string().max(5000).optional(), color: Color.optional(), status: z.enum(["active", "archived"]).optional(), spaceId: z.string().nullable().optional(), folderId: z.string().nullable().optional(), icon: z.string().max(30).optional() }), body);
        if (v.icon !== undefined) await q("update projects set icon = $2 where id = $1", [params.id, v.icon]);
        if (v.spaceId !== undefined || v.folderId !== undefined) {
          const place = await placement(a.workspaceId, v.spaceId, v.folderId);
          await q("update projects set space_id = $2, folder_id = $3 where id = $1", [params.id, place.spaceId, place.folderId]);
        }
        await q("update projects set name = coalesce($2, name), description = coalesce($3, description), color = coalesce($4, color), status = coalesce($5, status) where id = $1", [params.id, v.name ?? null, v.description ?? null, v.color ?? null, v.status ?? null]);
        return (await projectsOut([await one(`${PROJECT_SQL} where p.id = $1`, [params.id], "Project")]))[0]!;
      },
      "Editor",
      "edit projects",
    ),
  );

  app.delete(
    "/projects/:id",
    guarded(
      async ({ params }, a) => {
        await one("select id from projects where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Project");
        await q("delete from projects where id = $1", [params.id]);
        return noContent();
      },
      "Admin",
      "delete projects",
    ),
  );

  /** Every file attached to a task of this project, newest first. */
  app.get(
    "/projects/:id/files",
    guarded(async ({ params }, a) => {
      await one("select id from projects where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Project");
      const rows = await q<{ id: string; name: string; kind: string; size_label: string; mime: string | null; storage_key: string | null; task_id: string; title: string; display_id: string; created_at: string | Date }>(
        `select a.id, a.name, a.kind, a.size_label, a.mime, a.storage_key, t.id as task_id, t.title, t.display_id, x.created_at
           from task_assets x join tasks t on t.id = x.task_id join assets a on a.id = x.asset_id
          where t.project_id = $1 order by x.created_at desc limit 300`,
        [params.id],
      );
      const data: ProjectFile[] = rows.map((r) => ({ assetId: r.id, name: r.name, kind: r.kind, sizeLabel: r.size_label, mime: r.mime, url: r.storage_key ? publicFileUrl(r.storage_key, 3600) : null, taskId: r.task_id, taskTitle: r.title, taskDisplayId: r.display_id, addedAt: iso(r.created_at) }));
      return { data, nextCursor: null };
    }),
  );

  /* ---------- statuses ---------- */
  const StatusBody = z.object({ name: z.string().trim().min(1, "A status needs a name.").max(40), color: Color, icon: z.string().max(20).default(""), group: z.enum(STATUS_GROUPS) });
  const ownProject = (id: string, ws: string) => one("select id from projects where id = $1 and workspace_id = $2", [id, ws], "Project");
  const ownStatus = (id: string, ws: string) =>
    one<{ id: string; project_id: string; key: string; grp: string }>("select s.id, s.project_id, s.key, s.grp from task_statuses s join projects p on p.id = s.project_id where s.id = $1 and p.workspace_id = $2", [id, ws], "Status");

  app.post(
    "/projects/:id/statuses",
    guarded(
      async ({ params, body }, a) => {
        await ownProject(params.id, a.workspaceId);
        const v = parse(StatusBody, body);
        const all = await statusesOf(params.id);
        if (all.some((s) => s.name.toLowerCase() === v.name.toLowerCase())) throw invalid("This project already has a status with that name.");
        const key = `${v.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 24) || "status"}_${newId().slice(-4)}`;
        const last = Math.max(0, ...all.filter((s) => s.group === v.group).map((s) => s.position));
        await q("insert into task_statuses (id, project_id, key, name, color, icon, grp, position) values ($1,$2,$3,$4,$5,$6,$7,$8)", [newId(), params.id, key, v.name, v.color, v.icon, v.group, last + 1]);
        return { data: await statusesOf(params.id) };
      },
      "Editor",
      "edit statuses",
    ),
  );

  app.patch(
    "/statuses/:id",
    guarded(
      async ({ params, body }, a) => {
        const cur = await ownStatus(params.id, a.workspaceId);
        const v = parse(StatusBody.partial().extend({ position: z.number().optional() }), body);
        if (v.name) {
          const clash = (await statusesOf(cur.project_id)).find((s) => s.id !== cur.id && s.name.toLowerCase() === v.name!.toLowerCase());
          if (clash) throw invalid("This project already has a status with that name.");
        }
        await q("update task_statuses set name = coalesce($2, name), color = coalesce($3, color), grp = coalesce($4, grp), position = coalesce($5, position), icon = coalesce($6, icon) where id = $1", [cur.id, v.name ?? null, v.color ?? null, v.group ?? null, v.position ?? null, v.icon ?? null]);
        // Tasks in a status that becomes finished count as completed, and open again when it stops being finished.
        if (v.group) await q(`update tasks set completed_at = ${finished(v.group) ? "coalesce(completed_at, now())" : "null"} where project_id = $1 and status = $2`, [cur.project_id, cur.key]);
        return { data: await statusesOf(cur.project_id) };
      },
      "Editor",
      "edit statuses",
    ),
  );

  app.delete(
    "/statuses/:id",
    guarded(
      async ({ params, query }, a) => {
        const cur = await ownStatus(params.id, a.workspaceId);
        const all = await statusesOf(cur.project_id);
        if (all.length <= 1) throw invalid("A project needs at least one status.");
        const [use] = await q<{ n: number }>("select count(*)::int as n from tasks where project_id = $1 and status = $2", [cur.project_id, cur.key]);
        if (use!.n > 0) {
          const to = all.find((s) => s.id === query?.moveTo && s.id !== cur.id);
          if (!to) throw invalid(`${use!.n} tasks use this status. Choose another status to move them to.`);
          await q(`update tasks set status = $3, completed_at = ${finished(to.group) ? "coalesce(completed_at, now())" : "null"}, updated_at = now() where project_id = $1 and status = $2`, [cur.project_id, cur.key, to.key]);
        }
        await q("delete from task_statuses where id = $1", [cur.id]);
        return noContent();
      },
      "Editor",
      "edit statuses",
    ),
  );

  /* ---------- project docs ---------- */
  const docDto = (r: { id: string; project_id: string | null; space_id: string | null; folder_id: string | null; title: string; body: string; author_name: string; created_at: string | Date; updated_at: string | Date }): ProjectDoc => ({
    id: r.id, projectId: r.project_id, spaceId: r.space_id, folderId: r.folder_id, title: r.title, body: r.body, author: r.author_name, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
  });
  const DOC_COLS = "id, project_id, space_id, folder_id, title, body, author_name, created_at, updated_at";

  app.get(
    "/projects/:id/docs",
    guarded(async ({ params }, a) => {
      await ownProject(params.id, a.workspaceId);
      const rows = await q<any>(`select ${DOC_COLS} from project_docs where project_id = $1 order by updated_at desc`, [params.id]);
      return { data: rows.map(docDto), nextCursor: null };
    }),
  );

  app.post(
    "/projects/:id/docs",
    guarded(
      async ({ params, body }, a) => {
        await ownProject(params.id, a.workspaceId);
        const v = parse(z.object({ title: z.string().trim().min(1, "A doc needs a title.").max(160), body: z.string().max(100_000).default("") }), body);
        const id = newId();
        await q("insert into project_docs (id, project_id, workspace_id, title, body, author_name) values ($1,$2,$3,$4,$5,$6)", [id, params.id, a.workspaceId, v.title, v.body, a.user.name]);
        return docDto(await one<any>(`select ${DOC_COLS} from project_docs where id = $1`, [id], "Doc"));
      },
      "Editor",
      "write docs",
    ),
  );

  app.patch(
    "/docs/:id",
    guarded(
      async ({ params, body }, a) => {
        await one("select id from project_docs where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Doc");
        const v = parse(z.object({ title: z.string().trim().min(1).max(160).optional(), body: z.string().max(100_000).optional() }), body);
        await q("update project_docs set title = coalesce($2, title), body = coalesce($3, body), updated_at = now() where id = $1", [params.id, v.title ?? null, v.body ?? null]);
        return docDto(await one<any>(`select ${DOC_COLS} from project_docs where id = $1`, [params.id], "Doc"));
      },
      "Editor",
      "write docs",
    ),
  );

  app.delete(
    "/docs/:id",
    guarded(
      async ({ params }, a) => {
        await one("select id from project_docs where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Doc");
        await q("delete from project_docs where id = $1", [params.id]);
        return noContent();
      },
      "Editor",
      "delete docs",
    ),
  );

  /* ---------- tasks ---------- */
  app.get(
    "/tasks",
    guarded(async ({ query }, a) => {
      const f = parse(z.object({ project: z.string().optional(), status: z.string().optional(), assignee: z.string().optional(), q: z.string().optional(), mine: z.string().optional() }), query);
      const mine = f.mine === "1" ? (await q<{ id: string }>("select id from members where workspace_id = $1 and user_id = $2", [a.workspaceId, a.user.id]))[0]?.id ?? "none" : null;
      const rows = await q<TaskRow>(
        `${TASK_SQL} where t.workspace_id = $1 and ($2::text is null or t.project_id = $2) and ($3::text is null or t.status = $3 or lower(s.name) = lower($3)) and ($4::text is null or t.assignee_id = $4 or exists (select 1 from task_assignees xa where xa.task_id = t.id and xa.member_id = $4))
           and ($5::text is null or t.title ilike '%' || $5 || '%') order by t.position, t.created_at limit 500`,
        [a.workspaceId, f.project ?? null, f.status ?? null, mine ?? f.assignee ?? null, f.q?.trim() || null],
      );
      return { data: rows.map(taskDto), nextCursor: null };
    }),
  );

  app.get("/tasks/:id", guarded(({ params }, a) => taskDetail(params.id, a.workspaceId)));

  app.get(
    "/members/:id/activity",
    guarded(async ({ params }, a): Promise<MemberActivity> => {
      const m = await one<{ id: string; user_id: string | null }>("select id, user_id from members where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Member");
      const mine = "(t.assignee_id = $2 or exists (select 1 from task_assignees xa where xa.task_id = t.id and xa.member_id = $2))";
      const open = "coalesce(s.grp, 'active') not in ('done','complete')";
      const rows = await q<TaskRow>(`${TASK_SQL} where t.workspace_id = $1 and ${mine} and ${open} order by t.due_date nulls last, t.updated_at desc limit 40`, [a.workspaceId, m.id]);
      const [n] = await q<{ open: number; done: number }>(
        `select count(*) filter (where ${open})::int as open,
                count(*) filter (where not ${open} and t.completed_at >= date_trunc('month', now()))::int as done
           from tasks t left join task_statuses s on s.project_id = t.project_id and s.key = t.status where t.workspace_id = $1 and ${mine}`,
        [a.workspaceId, m.id],
      );
      const byUser = "c.author_id is not null and c.author_id = $2";
      const [c] = m.user_id ? await q<{ n: number }>(`select count(*)::int as n from task_comments c join tasks t on t.id = c.task_id where t.workspace_id = $1 and ${byUser}`, [a.workspaceId, m.user_id]) : [{ n: 0 }];
      const recent = m.user_id
        ? await q<{ id: string; body: string; created_at: string | Date; task_id: string; display_id: string; title: string; project_display_id: string }>(
            `select c.id, c.body, c.created_at, t.id as task_id, t.display_id, t.title, p.display_id as project_display_id
               from task_comments c join tasks t on t.id = c.task_id join projects p on p.id = t.project_id
              where t.workspace_id = $1 and ${byUser} order by c.created_at desc limit 20`,
            [a.workspaceId, m.user_id],
          )
        : [];
      return {
        openTasks: n?.open ?? 0, doneThisMonth: n?.done ?? 0, comments: c?.n ?? 0, tasks: rows.map(taskDto),
        recentComments: recent.map((r) => ({ id: r.id, body: r.body, at: iso(r.created_at), taskId: r.task_id, taskDisplayId: r.display_id, taskTitle: r.title, projectDisplayId: r.project_display_id })),
      };
    }),
  );

  app.post(
    "/tasks",
    guarded(
      async ({ body }, a) => {
        const v = parse(NewTask, body);
        return createTask(a.workspaceId, a.user.id, v);
      },
      "Editor",
      "create tasks",
    ),
  );

  app.patch(
    "/tasks/:id",
    guarded(
      async ({ params, body }, a) => {
        const v = parse(TaskPatch, body);
        return updateTask(a.workspaceId, params.id, v);
      },
      "Editor",
      "edit tasks",
    ),
  );

  app.delete(
    "/tasks/:id",
    guarded(
      async ({ params }, a) => {
        await taskRow(params.id, a.workspaceId);
        await q("delete from tasks where id = $1", [params.id]);
        return noContent();
      },
      "Editor",
      "delete tasks",
    ),
  );

  /* ---------- comments ---------- */
  app.post(
    "/tasks/:id/comments",
    guarded(
      async ({ params, body }, a) => {
        await taskRow(params.id, a.workspaceId);
        const v = parse(z.object({ body: z.string().trim().min(1, "Write something first.").max(5000) }), body);
        await q("insert into task_comments (id, task_id, author_id, author_name, body) values ($1,$2,$3,$4,$5)", [newId(), params.id, a.user.id, a.user.name, v.body]);
        await q("update tasks set updated_at = now() where id = $1", [params.id]);
        return { data: await commentsOf(params.id) };
      },
      "Editor",
      "comment",
    ),
  );

  /* ---------- attachments ---------- */
  /** Adds a file to a task: a new upload (multipart field file), or an asset that is already in the library ({ assetId }). */
  app.post(
    "/tasks/:id/attachments",
    guarded(
      async ({ params, body }, a) => {
        await taskRow(params.id, a.workspaceId);
        const f = (body ?? {}) as Record<string, unknown>;
        let assetId: string;
        if (f.file instanceof File) {
          assetId = await storeUpload(a.workspaceId, a.user.id, f.file);
        } else {
          assetId = parse(z.object({ assetId: z.string() }), body).assetId;
          await one("select id from assets where id = $1 and workspace_id = $2", [assetId, a.workspaceId], "Asset");
        }
        await q("insert into task_assets (task_id, asset_id) values ($1,$2) on conflict do nothing", [params.id, assetId]);
        await q("update tasks set updated_at = now() where id = $1", [params.id]);
        return { data: await attachmentsOf(params.id) };
      },
      "Editor",
      "attach files",
    ),
  );

  app.delete(
    "/tasks/:id/attachments/:assetId",
    guarded(
      async ({ params }, a) => {
        await taskRow(params.id, a.workspaceId);
        await q("delete from task_assets where task_id = $1 and asset_id = $2", [params.id, params.assetId]);
        return noContent();
      },
      "Editor",
      "remove attachments",
    ),
  );

  /** The AI review of an attached video: what is weak and how to fix it. */
  app.post(
    "/tasks/:id/attachments/:assetId/review",
    guarded(
      async ({ params, body, query }, a) => {
        const v = parse(z.object({ ai: z.string().optional() }), body ?? {});
        // A review takes minutes, longer than a proxy waits. The app starts it and polls the status; scripts pass ?wait=1.
        if (query?.wait === "1") return reviewAttachment(a.workspaceId, params.id, params.assetId, v.ai);
        await taskRow(params.id, a.workspaceId);
        const key = `${params.id}:${params.assetId}`;
        if (runs.get(key)?.state !== "running") {
          runs.set(key, { state: "running" });
          reviewAttachment(a.workspaceId, params.id, params.assetId, v.ai)
            .then(() => runs.set(key, { state: "done" }))
            .catch((e) => runs.set(key, { state: "failed", error: e instanceof Error ? e.message : "The review failed." }));
        }
        return { state: "running" };
      },
      "Editor",
      "review videos",
    ),
  );

  app.get(
    "/tasks/:id/attachments/:assetId/review",
    guarded(async ({ params }) => {
      const r = runs.get(`${params.id}:${params.assetId}`) ?? { state: "idle" };
      if (r.state !== "running") runs.delete(`${params.id}:${params.assetId}`);
      return r;
    }),
  );
}

/**
 * Raises a notification once per task for each stage of its deadline: due tomorrow, due today and
 * overdue. Changing the due date clears the mark, so a moved deadline alerts again.
 */
export async function runDueAlerts(now = new Date()): Promise<number> {
  const today = now.toISOString().slice(0, 10);
  const tomorrow = new Date(now.getTime() + 864e5).toISOString().slice(0, 10);
  const rows = await q<{ id: string; workspace_id: string; project_id: string; display_id: string; title: string; due_date: string | Date; due_alert: string; names: string | null }>(
    `select t.id, t.workspace_id, t.project_id, t.display_id, t.title, t.due_date, t.due_alert,
            (select string_agg(am.name, ', ' order by ta.at) from task_assignees ta join members am on am.id = ta.member_id where ta.task_id = t.id) as names
       from tasks t left join task_statuses s on s.project_id = t.project_id and s.key = t.status
      where t.due_date is not null and t.due_date <= $1::date and coalesce(s.grp, 'active') not in ('done', 'complete')`,
    [tomorrow],
  );
  let raised = 0;
  for (const r of rows) {
    const due = day(r.due_date)!;
    const stage = due < today ? "overdue" : due === today ? "today" : "tomorrow";
    const mark = `${stage}:${due}`;
    if (r.due_alert === mark) continue;
    const title = stage === "overdue" ? `${r.display_id} is overdue` : stage === "today" ? `${r.display_id} is due today` : `${r.display_id} is due tomorrow`;
    await q("insert into notifications (id, workspace_id, title, detail, kind, href) values ($1,$2,$3,$4,$5,$6)", [
      newId(), r.workspace_id, title, `${r.title}. Due ${due}${r.names ? `. Assigned to ${r.names}` : ". Nobody is assigned"}.`, "Tasks", `/projects/${r.project_id}?task=${r.id}`,
    ]);
    await q("update tasks set due_alert = $2 where id = $1", [r.id, mark]);
    raised++;
  }
  return raised;
}

export function startDueAlerts() {
  const tick = () => void runDueAlerts().catch((e) => log("alerts.failed", { error: String(e) }));
  setTimeout(tick, 15_000);
  setInterval(tick, 30 * 60_000);
}
