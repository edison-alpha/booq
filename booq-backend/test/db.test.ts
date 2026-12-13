import { afterAll, expect, test } from "bun:test";
import { db, resetDbForTests } from "../src/lib/db/client.ts";

process.env.BOOQ_PGLITE_DIR = "memory://";
afterAll(resetDbForTests);

test("migrations apply on an empty database", async () => {
  const d = await db();
  const rows = await d.query<{ id: string }>("select id from schema_migrations order by id");
  expect(rows.map((r) => r.id)).toEqual(["001_core", "002_app", "003_secrets", "004_publishing", "005_engines", "006_skills", "007_visual_style", "008_brand_docs", "009_video_reviews", "010_projects", "011_shorts_to_tasks", "012_statuses_docs", "013_spaces", "014_icons", "015_assignees_alerts", "016_status_icons", "017_workspace_icon", "018_topics_publications", "019_events", "020_account_metrics"]);
});
