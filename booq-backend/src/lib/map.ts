import type {
  Account,
  ApiKey,
  Asset,
  Channel,
  InboxMessage,
  Job,
  JobDetail,
  JobRevision,
  Member,
  Notification,
  Post,
  Short,
  Workspace,
} from "@booq/api-types";
import type { Row } from "./db/client.ts";
import { iso, isoOrNull } from "./http.ts";
import { publicFileUrl } from "./publish.ts";

type R = Row & Record<string, any>;

export const SHORT_COLS = `s.id, s.display_id, s.title, s.series, s.stage, s.platforms, s.length_sec, s.due_date::text as due_date,
  s.scheduled_at, s.owners, s.tags, s.notes, s.comment_count, s.current_job_id, s.updated_at, s.cover, s.tag, s.model,
  s.draft_progress, s.views, s.engagement, s.duration, s.revision_note, s.time_label`;

export const short = (r: R): Short => ({
  id: r.id,
  displayId: r.display_id,
  title: r.title,
  series: r.series ?? null,
  stage: r.stage,
  platforms: r.platforms ?? [],
  lengthSec: r.length_sec,
  dueDate: r.due_date ?? null,
  scheduledAt: isoOrNull(r.scheduled_at),
  owners: r.owners ?? [],
  tags: r.tags ?? [],
  notes: r.notes ?? "",
  commentCount: r.comment_count ?? 0,
  currentJobId: r.current_job_id ?? null,
  updatedAt: iso(r.updated_at),
  cover: r.cover ?? null,
  tag: r.tag ?? null,
  model: r.model ?? null,
  draftProgress: r.draft_progress ?? null,
  views: r.views ?? null,
  engagement: r.engagement ?? null,
  duration: r.duration ?? null,
  time: r.time_label ?? null,
  revisionNote: r.revision_note ?? null,
});

export const JOB_COLS = `j.id, j.display_id, j.type, j.status, j.short_id, j.current_step, j.progress, j.revision_no, j.cost_usd,
  j.error_code, j.error_detail, j.requested_by, j.updated_at, j.created_at, j.steps, j.shot_count, j.current_shot, j.owner,
  s.title as short_title, s.platforms as short_platforms`;

export const JOB_FROM = "jobs j left join shorts s on s.id = j.short_id";

export const job = (r: R): Job => ({
  id: r.id,
  displayId: r.display_id,
  type: r.type,
  status: r.status,
  shortId: r.short_id ?? null,
  shortTitle: r.short_title ?? null,
  platforms: r.short_platforms ?? [],
  currentStep: r.current_step ?? null,
  progress: r.progress,
  revisionNo: r.revision_no,
  costUsd: Math.round((r.cost_usd ?? 0) * 10_000) / 10_000,
  errorCode: r.error_code ?? null,
  errorDetail: r.error_detail ?? null,
  requestedBy: r.requested_by,
  updatedAt: iso(r.updated_at),
});

export const jobDetail = (r: R, revisions: R[], log: R[]): JobDetail => ({
  ...job(r),
  owner: r.owner || "booq",
  createdAt: iso(r.created_at),
  shotCount: r.shot_count ?? 0,
  currentShot: r.current_shot ?? 0,
  steps: r.steps ?? [],
  revisions: revisions.map(
    (x): JobRevision => ({
      id: x.id,
      version: x.version,
      instruction: x.instruction,
      author: x.author,
      at: iso(x.created_at),
      status: x.status,
    }),
  ),
  log: log.map((x) => ({ at: iso(x.at), text: x.text })),
});

export const post = (r: R): Post => ({
  id: r.id,
  shortId: r.short_id ?? null,
  platform: r.platform,
  title: r.title,
  scheduledAt: iso(r.scheduled_at),
  status: r.status,
  note: r.note ?? "",
});

export const account = (r: R): Account => ({
  id: r.id,
  platform: r.platform,
  handle: r.handle,
  status: r.status,
  followers: r.followers,
  followersDelta: r.followers_delta,
  lastSync: iso(r.last_sync_at),
  views30d: r.views_30d,
  engagement: r.engagement,
});

export const inbox = (r: R): InboxMessage => ({
  id: r.id,
  username: r.username,
  platform: r.platform,
  kind: r.kind,
  tag: r.tag,
  text: r.text,
  at: iso(r.at),
  unread: r.unread,
  done: r.done,
  onShort: r.on_short ?? null,
  suggestedReply: r.suggested_reply ?? "",
  reply: r.reply ?? null,
});

export const channel = (r: R): Channel => ({
  id: r.id,
  handle: r.handle,
  platform: r.platform,
  niche: r.niche,
  followers: r.followers,
  avgViews: r.avg_views,
  cadence: r.cadence,
  format: r.format,
  status: r.status,
  progress: r.progress,
  analyzedAt: isoOrNull(r.analyzed_at),
});

export const ASSET_COLS = `a.id, a.name, a.kind, a.size_label, a.meta, a.duration, a.folder, a.created_at, a.storage_key, a.mime,
  coalesce((select array_agg(distinct s.title) from asset_usages u join shorts s on s.id = u.short_id where u.asset_id = a.id), '{}') as used_in`;

export const asset = (r: R): Asset => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  size: r.size_label,
  meta: r.meta,
  duration: r.duration ?? null,
  folder: r.folder,
  createdAt: iso(r.created_at),
  usedIn: r.used_in ?? [],
  mime: r.mime ?? null,
  url: r.storage_key ? publicFileUrl(r.storage_key, 3600) : null,
});

export const member = (r: R, workspaceNames: string[]): Member => ({
  id: r.id,
  name: r.name,
  email: r.email,
  role: r.role,
  workspaces: workspaceNames,
  twoFactor: r.two_factor,
  lastActive: iso(r.last_active_at),
});

export const workspace = (r: R, spentMonthUsd: number): Workspace => ({
  id: r.id,
  name: r.name,
  shorts: r.shorts ?? 0,
  accounts: r.accounts ?? 0,
  members: r.members ?? 0,
  brandVoice: r.brand_voice ?? "",
  postingTimes: r.posting_times ?? [],
  dailyBudgetUsd: r.daily_budget_usd,
  monthlyBudgetUsd: r.monthly_budget_usd,
  spentMonthUsd: Math.round(spentMonthUsd * 100) / 100,
  skills: Array.isArray(r.skills) ? r.skills : [],
  visualStyle: r.visual_style ?? "",
  about: r.about ?? "",
  icon: r.icon ?? "",
  color: r.color ?? "#2563eb",
  language: r.language,
  timezone: r.timezone,
});

export const notification = (r: R): Notification => ({
  id: r.id,
  title: r.title,
  detail: r.detail,
  at: iso(r.at),
  unread: r.unread,
  kind: r.kind,
  href: r.href,
});

export const apiKey = (r: R): ApiKey => ({
  id: r.id,
  name: r.name,
  createdAt: iso(r.created_at),
  lastUsed: r.last_used_at ? iso(r.last_used_at) : "",
});
