import { buildApp } from "./app.ts";
import { db } from "./lib/db/client.ts";
import { env } from "./lib/env.ts";
import { log } from "./lib/log.ts";

await db();
const app = buildApp().listen({ port: env().port, hostname: "0.0.0.0" });
log("server.started", { port: env().port });

const { startDueAlerts } = await import("./routes/projects.ts");
startDueAlerts();
const { startEventReminders } = await import("./routes/events.ts");
startEventReminders();

if (env().workerEnabled) {
  const { startWorker } = await import("./worker/index.ts");
  startWorker();
}
export default app;
