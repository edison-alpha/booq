import { afterAll, expect, test } from "bun:test";
import { db, resetDbForTests } from "../src/lib/db/client.ts";

process.env.BOOQ_PGLITE_DIR = "memory://";
afterAll(resetDbForTests);

test("migrations apply on an empty database", async () => {
  const d = await db();
  const rows = await d.query<{ id: string }>("select id from schema_migrations order by id");
  expect(rows.map((r) => r.id)).toEqual(["001_core", "002_app", "003_secrets"]);
});
