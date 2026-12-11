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
];
