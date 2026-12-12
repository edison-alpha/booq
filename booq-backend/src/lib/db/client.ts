import { loadSecrets } from "../secrets.ts";
import { resolve } from "node:path";
import { env } from "../env.ts";
import { log } from "../log.ts";
import { MIGRATIONS } from "./schema.ts";

export type Row = Record<string, unknown>;

export type Db = {
  query<T extends Row = Row>(text: string, params?: unknown[]): Promise<T[]>;
  tx<R>(fn: (db: Pick<Db, "query">) => Promise<R>): Promise<R>;
  close(): Promise<void>;
  kind: "postgres" | "pglite";
};

/**
 * One SQL dialect, two drivers. DATABASE_URL selects a real Postgres server. Without it the server runs embedded
 * Postgres (PGlite) persisted to BOOQ_PGLITE_DIR, or in memory when that is "memory://" (tests).
 */
async function connect(): Promise<Db> {
  const { databaseUrl, pgliteDir } = env();
  if (databaseUrl) {
    const { default: postgres } = await import("postgres");
    const sql = postgres(databaseUrl, { max: 5, onnotice: () => undefined });
    const run = (s: typeof sql) => async <T extends Row>(text: string, params: unknown[] = []) =>
      (await s.unsafe(text, params as never[])) as unknown as T[];
    return {
      kind: "postgres",
      query: run(sql),
      tx: (fn) => sql.begin((t) => fn({ query: run(t as unknown as typeof sql) })) as Promise<never>,
      close: () => sql.end(),
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const lite = await PGlite.create(pgliteDir.startsWith("memory://") ? pgliteDir : resolve(process.cwd(), pgliteDir));
  const run = (s: Pick<typeof lite, "query">) => async <T extends Row>(text: string, params: unknown[] = []) =>
    (await s.query<T>(text, params)).rows;
  return { kind: "pglite", query: run(lite), tx: (fn) => lite.transaction((t) => fn({ query: run(t) })), close: () => lite.close() };
}

/** Arbitrary constant key for the advisory lock that serializes migrations across instances. */
const MIGRATION_LOCK = 56_100_000_001;

async function migrate(db: Db) {
  await db.tx(async (t) => {
    if (db.kind === "postgres") await t.query("select pg_advisory_xact_lock($1)", [MIGRATION_LOCK]);
    await t.query("create table if not exists schema_migrations (id text primary key, applied_at timestamptz not null default now())");
    const applied = new Set((await t.query<{ id: string }>("select id from schema_migrations")).map((r) => r.id));
    for (const m of MIGRATIONS) {
      if (applied.has(m.id)) continue;
      for (const statement of m.sql.split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) await t.query(statement);
      await t.query("insert into schema_migrations (id) values ($1)", [m.id]);
      log("db.migrated", { id: m.id });
    }
  });
}

let instance: Promise<Db> | undefined;

export function db(): Promise<Db> {
  instance ??= connect().then(async (d) => {
    await migrate(d);
    await loadSecrets(d);
    return d;
  });
  return instance;
}

export async function resetDbForTests() {
  if (instance) await (await instance).close();
  instance = undefined;
}
