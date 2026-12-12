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
];
