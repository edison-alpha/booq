/** Each statement ends with ";" and a newline, which is how migrate() splits them. */
export const MIGRATIONS: { id: string; sql: string }[] = [
  {
    id: "001_core",
    sql: `
create table users (
  id text primary key,
  email text not null unique,
  name text not null,
  avatar_url text,
  google_sub text not null unique,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);
create table workspaces (
  id text primary key,
  name text not null,
  owner_id text not null references users(id),
  timezone text not null default 'Asia/Jakarta',
  short_seq integer not null default 100,
  job_seq integer not null default 1000,
  created_at timestamptz not null default now()
);
create table shorts (
  id text primary key,
  workspace_id text not null references workspaces(id),
  display_id text not null,
  title text not null,
  series text,
  stage text not null default 'Ideas',
  platforms jsonb not null default '[]',
  length_sec integer not null default 45,
  due_date date,
  scheduled_at timestamptz,
  owners jsonb not null default '[]',
  tags jsonb not null default '[]',
  notes text not null default '',
  comment_count integer not null default 0,
  current_job_id text,
  created_by text not null references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (workspace_id, display_id)
);
create index shorts_ws_stage on shorts (workspace_id, stage) where deleted_at is null;
create table jobs (
  id text primary key,
  workspace_id text not null references workspaces(id),
  display_id text not null,
  type text not null,
  status text not null default 'queued',
  short_id text references shorts(id),
  parent_job_id text,
  revision_no integer not null default 1,
  current_step text,
  progress real not null default 0,
  cost_usd real not null default 0,
  error_code text,
  error_detail text,
  attempts integer not null default 0,
  requested_by text not null default 'user',
  payload jsonb not null default '{}',
  run_after timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, display_id)
);
create index jobs_ws_updated on jobs (workspace_id, updated_at desc);
create index jobs_queue on jobs (status, run_after);
create table idempotency_keys (
  key text not null,
  user_id text not null,
  response jsonb not null,
  created_at timestamptz not null default now(),
  primary key (key, user_id)
);
`,
  },
  {
    id: "002_app",
    sql: `
create table members (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  user_id text references users(id),
  email text not null,
  name text not null,
  role text not null,
  two_factor text not null default 'off',
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);
alter table workspaces add column brand_voice text not null default '';
alter table workspaces add column posting_times jsonb not null default '["19:00"]';
alter table workspaces add column daily_budget_usd real not null default 2;
alter table workspaces add column monthly_budget_usd real not null default 30;
alter table workspaces add column about text not null default '';
alter table workspaces add column language text not null default 'Indonesian';
alter table shorts add column cover text;
alter table shorts add column tag text;
alter table shorts add column model text;
alter table shorts add column draft_progress real;
alter table shorts add column views integer;
alter table shorts add column engagement real;
alter table shorts add column duration text;
alter table shorts add column revision_note text;
alter table shorts add column time_label text;
alter table jobs add column steps jsonb not null default '[]';
alter table jobs add column shot_count integer not null default 0;
alter table jobs add column current_shot integer not null default 0;
alter table jobs add column owner text not null default '';
create table scripts (
  id text primary key,
  short_id text not null references shorts(id) on delete cascade,
  version integer not null,
  beats jsonb not null,
  author text not null,
  created_at timestamptz not null default now(),
  unique (short_id, version)
);
create table job_revisions (
  id text primary key,
  job_id text not null references jobs(id) on delete cascade,
  version text not null,
  scope text,
  instruction text not null,
  author text not null,
  status text not null default 'Pending',
  created_at timestamptz not null default now()
);
create table job_logs (
  id bigserial primary key,
  job_id text not null references jobs(id) on delete cascade,
  at timestamptz not null default now(),
  text text not null
);
create index job_logs_job on job_logs (job_id, id desc);
create table accounts (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  platform text not null,
  handle text not null,
  status text not null default 'Connected',
  followers integer not null default 0,
  followers_delta text not null default '+0',
  last_sync_at timestamptz not null default now(),
  views_30d integer not null default 0,
  engagement real not null default 0,
  credential_ref text,
  created_at timestamptz not null default now(),
  unique (workspace_id, platform, handle)
);
create table posts (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  short_id text references shorts(id) on delete set null,
  account_id text references accounts(id) on delete set null,
  platform text not null,
  title text not null,
  scheduled_at timestamptz not null,
  status text not null default 'scheduled',
  note text not null default '',
  caption text not null default '',
  youtube_title text,
  label_ai boolean not null default false,
  published_at timestamptz,
  attempts integer not null default 0,
  created_at timestamptz not null default now()
);
create index posts_due on posts (status, scheduled_at);
create index posts_ws_time on posts (workspace_id, scheduled_at);
create table inbox_messages (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  username text not null,
  platform text not null,
  kind text not null,
  tag text not null default 'Needs a human',
  text text not null,
  at timestamptz not null default now(),
  unread boolean not null default true,
  done boolean not null default false,
  on_short text,
  suggested_reply text not null default '',
  reply text,
  external_id text,
  unique (workspace_id, platform, external_id)
);
create table channels (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  handle text not null,
  platform text not null,
  niche text not null default '-',
  followers text not null default '-',
  avg_views text not null default '-',
  cadence text not null default '-',
  format text not null default '',
  status text not null default 'Queued',
  progress real not null default 0,
  analyzed_at timestamptz,
  report jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (workspace_id, handle)
);
create table assets (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  name text not null,
  kind text not null,
  size_label text not null default '',
  meta text not null default '',
  duration text,
  folder text not null default 'Raw footage',
  storage_key text,
  mime text,
  size_bytes bigint not null default 0,
  created_by text references users(id),
  created_at timestamptz not null default now()
);
create table asset_usages (
  asset_id text not null references assets(id) on delete cascade,
  short_id text not null references shorts(id) on delete cascade,
  role text not null,
  primary key (asset_id, short_id, role)
);
create table integrations_state (
  workspace_id text not null references workspaces(id) on delete cascade,
  key text not null,
  enabled boolean not null default false,
  note text not null default '',
  config jsonb not null default '{}',
  primary key (workspace_id, key)
);
create table api_keys (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  name text not null,
  prefix text not null,
  hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create table user_prefs (
  user_id text primary key references users(id) on delete cascade,
  data jsonb not null default '{}'
);
create table notifications (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  title text not null,
  detail text not null default '',
  at timestamptz not null default now(),
  unread boolean not null default true,
  kind text not null,
  href text not null default ''
);
create index notifications_ws on notifications (workspace_id, at desc);
create table storyboards (
  short_id text primary key references shorts(id) on delete cascade,
  version integer not null default 0,
  status text not null default 'draft',
  panels jsonb not null default '[]',
  notes jsonb not null default '[]',
  updated_at timestamptz not null default now()
);
create table short_references (
  id text primary key,
  short_id text not null references shorts(id) on delete cascade,
  kind text not null,
  title text not null,
  url text,
  asset_id text references assets(id) on delete set null,
  note text not null default '',
  panel_ids jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create table audio_plans (
  short_id text primary key references shorts(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table produce_plans (
  short_id text primary key references shorts(id) on delete cascade,
  engine text not null default 'kling'
);
create table ai_calls (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  job_id text,
  provider text not null,
  model text not null,
  purpose text not null,
  units jsonb not null default '{}',
  cost_usd real not null default 0,
  created_at timestamptz not null default now()
);
create index ai_calls_ws on ai_calls (workspace_id, created_at);
create table agent_messages (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  user_id text not null references users(id),
  role text not null,
  data jsonb not null,
  at timestamptz not null default now()
);
create index agent_messages_ws on agent_messages (workspace_id, at);
create table agent_tasks (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  title text not null,
  detail text not null default '',
  platform text not null default 'TikTok',
  done boolean not null default false,
  created_at timestamptz not null default now()
);
`,
  },
  {
    id: "003_secrets",
    sql: `
create table provider_secrets (
  name text primary key,
  value_enc text not null,
  updated_at timestamptz not null default now()
);
`,
  },
  {
    id: "004_publishing",
    sql: `
alter table posts add column gcal_event_id text;
alter table posts add column gcal_synced_at timestamptz;
alter table posts add column remote_id text;
`,
  },
  {
    id: "005_engines",
    sql: `
alter table produce_plans alter column engine set default 'slides';
alter table produce_plans add column image_model text not null default '';
`,
  },
  {
    id: "006_skills",
    sql: `
alter table workspaces add column skills jsonb not null default '[]';
`,
  },
  {
    id: "007_visual_style",
    sql: `
alter table workspaces add column visual_style text not null default '';
`,
  },
  {
    id: "008_brand_docs",
    sql: `
create table workspace_docs (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  kind text not null check (kind in ('prd','brand_assets','brand_kit')),
  name text not null,
  content text not null,
  source text not null default 'md',
  created_at timestamptz not null default now()
);
create index workspace_docs_ws on workspace_docs (workspace_id, created_at);
`,
  },
  {
    id: "009_video_reviews",
    sql: `
create table video_reviews (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  short_id text not null references shorts(id) on delete cascade,
  asset_id text references assets(id) on delete set null,
  result jsonb not null,
  created_at timestamptz not null default now()
);
create index video_reviews_short on video_reviews (short_id, created_at desc);
`,
  },
  {
    id: "010_projects",
    sql: `
create table projects (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  display_id text not null,
  name text not null,
  description text not null default '',
  color text not null default '#3b82f6',
  status text not null default 'active',
  created_by text references users(id),
  created_at timestamptz not null default now(),
  unique (workspace_id, display_id)
);
create table tasks (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  project_id text not null references projects(id) on delete cascade,
  display_id text not null,
  title text not null,
  description text not null default '',
  status text not null default 'todo',
  priority text not null default 'medium',
  assignee_id text references members(id) on delete set null,
  due_date date,
  labels jsonb not null default '[]',
  position real not null default 0,
  created_by text references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (workspace_id, display_id)
);
create index tasks_project on tasks (project_id, status, position);
create index tasks_assignee on tasks (assignee_id) where status <> 'done';
create table task_comments (
  id text primary key,
  task_id text not null references tasks(id) on delete cascade,
  author_id text references users(id) on delete set null,
  author_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create table task_assets (
  task_id text not null references tasks(id) on delete cascade,
  asset_id text not null references assets(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, asset_id)
);
alter table video_reviews alter column short_id drop not null;
alter table video_reviews add column task_id text references tasks(id) on delete cascade;
create index video_reviews_task on video_reviews (task_id, asset_id, created_at desc);
`,
  },
  {
    id: "011_shorts_to_tasks",
    // Copies every short into a task of a "Content Pipeline" project. Shorts, scripts, jobs, posts and assets stay untouched.
    sql: `
alter table projects add column source text;
alter table tasks add column source_short_id text unique;
insert into projects (id, workspace_id, display_id, name, description, color, status, created_by, created_at)
select 'prj_mig_' || w.workspace_id,
       w.workspace_id,
       'P-' || (coalesce((select max(substring(p.display_id from 3)::int) from projects p where p.workspace_id = w.workspace_id and p.display_id ~ '^P-[0-9]+$'), 0) + 1),
       'Content Pipeline',
       'Imported from the video pipeline. Each short is a task; its original stage is kept as a label.',
       '#3b82f6', 'active',
       (select s.created_by from shorts s where s.workspace_id = w.workspace_id order by s.created_at limit 1),
       now()
from (select distinct workspace_id from shorts where deleted_at is null) w;
update projects set source = 'shorts' where id like 'prj_mig_%';
insert into tasks (id, workspace_id, project_id, display_id, title, description, status, priority, due_date, labels, position, created_by, created_at, updated_at, completed_at, source_short_id)
select 'tsk_mig_' || s.id,
       s.workspace_id,
       'prj_mig_' || s.workspace_id,
       'T-' || (coalesce((select max(substring(t.display_id from 3)::int) from tasks t where t.workspace_id = s.workspace_id and t.display_id ~ '^T-[0-9]+$' and t.source_short_id is null), 0)
                + row_number() over (partition by s.workspace_id order by s.created_at, s.id)),
       s.title,
       trim(both E'\n' from
         coalesce(nullif(s.notes, ''), '') || E'\n\n' ||
         'Imported short ' || s.display_id ||
         ' · ' || s.length_sec || 's' ||
         case when jsonb_array_length(s.platforms) > 0 then ' · ' || (select string_agg(x, ', ') from jsonb_array_elements_text(s.platforms) x) else '' end ||
         case when s.series is not null and s.series <> '' then ' · series ' || s.series else '' end),
       case s.stage when 'Ideas' then 'todo' when 'Scripting' then 'todo' when 'Producing' then 'in_progress' when 'Needs revision' then 'in_progress'
                    when 'Ready to post' then 'review' when 'Scheduled' then 'review' when 'Published' then 'done' else 'todo' end,
       case when s.stage = 'Needs revision' then 'high' else 'medium' end,
       s.due_date,
       jsonb_build_array('Stage: ' || s.stage),
       row_number() over (partition by s.workspace_id, s.stage order by s.created_at, s.id)::real * 1024,
       s.created_by, s.created_at, s.updated_at,
       case when s.stage = 'Published' then s.updated_at end,
       s.id
from shorts s where s.deleted_at is null;
insert into task_assets (task_id, asset_id)
select 'tsk_mig_' || u.short_id, u.asset_id
from asset_usages u join shorts s on s.id = u.short_id and s.deleted_at is null
on conflict do nothing;
insert into task_comments (id, task_id, author_id, author_name, body, created_at)
select 'tcm_mig_' || s.id, 'tsk_mig_' || s.id, null, 'booq import', 'Revision note: ' || s.revision_note, s.updated_at
from shorts s where s.deleted_at is null and s.revision_note is not null and s.revision_note <> '';
update video_reviews v set task_id = 'tsk_mig_' || v.short_id
where v.short_id is not null and v.task_id is null and exists (select 1 from tasks t where t.id = 'tsk_mig_' || v.short_id);
`,
  },
  {
    id: "012_statuses_docs",
    sql: `
create table task_statuses (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  key text not null,
  name text not null,
  color text not null default '#6b7280',
  grp text not null,
  position real not null default 0,
  unique (project_id, key)
);
create table project_docs (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  workspace_id text not null references workspaces(id) on delete cascade,
  title text not null,
  body text not null default '',
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index project_docs_project on project_docs (project_id, updated_at desc);
insert into task_statuses (id, project_id, key, name, color, grp, position)
select 'tst_' || p.id || '_' || d.key, p.id, d.key, d.name, d.color, d.grp, d.pos
from projects p cross join (values
  ('backlog', 'Backlog', '#9ca3af', 'backlog', 1),
  ('todo', 'To do', '#6b7280', 'active', 2),
  ('in_progress', 'In progress', '#f59e0b', 'active', 3),
  ('review', 'In review', '#8b5cf6', 'active', 4),
  ('done', 'Done', '#22c55e', 'done', 5),
  ('complete', 'Complete', '#16a34a', 'complete', 6)
) as d(key, name, color, grp, pos);
`,
  },
  {
    id: "013_spaces",
    sql: `
create table spaces (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  name text not null,
  color text not null default '#3b82f6',
  position real not null default 0,
  created_at timestamptz not null default now()
);
create table folders (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  space_id text not null references spaces(id) on delete cascade,
  name text not null,
  position real not null default 0,
  created_at timestamptz not null default now()
);
alter table projects add column space_id text references spaces(id) on delete set null;
alter table projects add column folder_id text references folders(id) on delete set null;
alter table project_docs alter column project_id drop not null;
alter table project_docs add column space_id text references spaces(id) on delete set null;
alter table project_docs add column folder_id text references folders(id) on delete set null;
`,
  },
  {
    id: "014_icons",
    sql: `
alter table spaces add column icon text not null default '';
alter table projects add column icon text not null default '';
`,
  },
  {
    id: "015_assignees_alerts",
    sql: `
create table task_assignees (
  task_id text not null references tasks(id) on delete cascade,
  member_id text not null references members(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (task_id, member_id)
);
insert into task_assignees (task_id, member_id) select id, assignee_id from tasks where assignee_id is not null;
alter table tasks add column due_alert text not null default '';
`,
  },
  {
    id: "016_status_icons",
    sql: `
alter table task_statuses add column icon text not null default '';
`,
  },
  {
    id: "017_workspace_icon",
    sql: `
alter table workspaces add column icon text not null default '';
alter table workspaces add column color text not null default '#2563eb';
`,
  },
  {
    id: "018_topics_publications",
    // Topic groups tasks, publications trace where a task went live. Existing tasks are filled from what they already carry:
    // the short they came from (series, platforms, published posts, tags) and the hashtags in their titles.
    sql: `
alter table tasks add column topic text not null default '';
alter table tasks add column publications jsonb not null default '[]';
update tasks t set publications = coalesce((
  select jsonb_agg(jsonb_build_object(
    'platform', p.platform,
    'state', case when s.stage = 'Published' or exists (select 1 from posts po where po.short_id = s.id and po.platform = p.platform and po.status = 'published') then 'published' else 'planned' end,
    'url', '',
    'at', (select to_char(max(po.published_at) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') from posts po where po.short_id = s.id and po.platform = p.platform and po.status = 'published')
  ))
  from shorts s, jsonb_array_elements_text(s.platforms) as p(platform)
  where s.id = t.source_short_id
), '[]'::jsonb) where t.source_short_id is not null;
update tasks t set labels = coalesce((
  select jsonb_agg(d.l order by d.o) from (
    select u.l, u.o from (
      select distinct on (lower(c.l)) c.l, c.o from (
        select a.l, a.o from jsonb_array_elements_text(t.labels) with ordinality as a(l, o)
        union all
        select r.m[1], 100 + r.n from regexp_matches(t.title, '#([[:alnum:]_]+)', 'g') with ordinality as r(m, n)
        union all
        select b.l, 200 + b.o from shorts s, jsonb_array_elements_text(s.tags) with ordinality as b(l, o) where s.id = t.source_short_id
      ) c where length(c.l) between 1 and 30 order by lower(c.l), c.o
    ) u order by u.o limit 10
  ) d
), '[]'::jsonb);
update tasks t set topic = coalesce(
  nullif(trim((select s.series from shorts s where s.id = t.source_short_id)), ''),
  (select r.m[1] from regexp_matches(t.title, '#([[:alnum:]_]+)', 'g') with ordinality as r(m, n)
    where lower(r.m[1]) not in ('shorts', 'short', 'fyp', 'foryou', 'foryoupage', 'viral', 'reels', 'tiktok', 'youtube', 'trending') order by r.n limit 1),
  ''
) where t.topic = '';
create index tasks_topic on tasks (project_id, topic);
`,
  },
  {
    id: "019_events",
    // Events are scheduled in booq itself. Google Calendar is an optional mirror: gcal_hash remembers what was last sent.
    sql: `
create table events (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  title text not null,
  detail text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  remind_min integer,
  reminded_at timestamptz,
  task_id text references tasks(id) on delete set null,
  created_by text references users(id) on delete set null,
  gcal_event_id text,
  gcal_hash text,
  created_at timestamptz not null default now()
);
create index events_ws on events (workspace_id, starts_at);
`,
  },
  {
    id: "020_account_metrics",
    // One row per reading of an account. Growth is worked out from the rows, never stored.
    sql: `
create table account_metrics (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  platform text not null,
  handle text not null,
  followers bigint,
  following bigint,
  posts bigint,
  views bigint,
  likes bigint,
  comments bigint,
  shares bigint,
  note text not null default '',
  at timestamptz not null default now()
);
create index account_metrics_ws on account_metrics (workspace_id, at desc);
`,
  },
];
