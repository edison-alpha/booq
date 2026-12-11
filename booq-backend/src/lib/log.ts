export function log(event: string, data: Record<string, unknown> = {}, level: "info" | "warn" | "error" = "info") {
  console[level === "info" ? "log" : level](JSON.stringify({ t: new Date().toISOString(), level, event, ...data }));
}
