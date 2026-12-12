import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { writeFile } from "node:fs/promises";
import type { HermesAccount, HermesLogin, HermesStatus } from "@booq/api-types";
import { env } from "./env.ts";
import { AppError, notFound } from "./errors.ts";
import { newId } from "./http.ts";
import { log } from "./log.ts";

/** Providers the app can connect to Hermes. OAuth ones sign in in the browser, API-key ones store a pooled key. */
export const HERMES_PROVIDERS = [
  { id: "nous", name: "Nous Portal", kind: "oauth" },
  { id: "openai-codex", name: "ChatGPT (Codex)", kind: "oauth" },
  { id: "anthropic", name: "Claude Pro or Max", kind: "oauth" },
  { id: "gemini", name: "Gemini", kind: "api_key" },
] as const;

const find = (id: string) => HERMES_PROVIDERS.find((p) => p.id === id);
const known = (id: string) => {
  const p = find(id);
  if (!p) throw new AppError(400, "input.invalid", "Pick one of the listed providers.");
  return p;
};

const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]/g;
const LABEL = /^[\w .@-]{1,40}$/;

function childEnv() {
  const { hermesHome } = env();
  return { ...process.env, PYTHONUNBUFFERED: "1", NO_COLOR: "1", ...(hermesHome ? { HERMES_HOME: hermesHome } : {}) };
}

/** Runs a short Hermes command and returns its text output. */
function run(args: string[], timeoutMs = 20_000): Promise<{ code: number; out: string }> {
  return new Promise((resolve) => {
    let out = "";
    const p = spawn(env().hermesBin, args, { env: childEnv(), stdio: ["ignore", "pipe", "pipe"] });
    const t = setTimeout(() => p.kill(), timeoutMs);
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("error", () => {
      clearTimeout(t);
      resolve({ code: 127, out: "The hermes command was not found on this server." });
    });
    p.on("close", (code) => {
      clearTimeout(t);
      resolve({ code: code ?? 1, out: out.replace(ANSI, "").trim() });
    });
  });
}

/** Reads `hermes auth list`: a header per provider, then one `#n  label  type  source` line per credential. */
async function accountsByProvider(): Promise<Map<string, HermesAccount[]>> {
  const r = await run(["auth", "list"]);
  const out = new Map<string, HermesAccount[]>();
  let cur: string | null = null;
  for (const line of r.out.split("\n")) {
    const head = line.match(/^(\S+) \(\d+ credentials?\):/);
    if (head) {
      cur = head[1]!;
      out.set(cur, []);
      continue;
    }
    const row = line.match(/^\s*#(\d+)\s+(\S+)\s+(\S+)/);
    if (row && cur) out.get(cur)!.push({ index: Number(row[1]), label: row[2]!, type: row[3] === "oauth" ? "oauth" : "api_key" });
  }
  return out;
}

export async function hermesStatus(): Promise<HermesStatus> {
  const { hermesUrl, hermesKey } = env();
  let gateway: HermesStatus["gateway"] = "not_configured";
  if (hermesUrl) {
    gateway = (await fetch(`${hermesUrl.replace(/\/$/, "")}/models`, { headers: hermesKey ? { authorization: `Bearer ${hermesKey}` } : {}, signal: AbortSignal.timeout(4000) })
      .then((r) => (r.ok ? "online" : "offline"))
      .catch(() => "offline")) as HermesStatus["gateway"];
  }
  const [prov, model, accounts] = await Promise.all([run(["config", "get", "model.provider"]), run(["config", "get", "model.default"]), accountsByProvider()]);
  const clean = (r: { code: number; out: string }) => (r.code === 0 && r.out && !/\n/.test(r.out) ? r.out : null);
  return {
    gateway,
    provider: clean(prov),
    model: clean(model),
    providers: HERMES_PROVIDERS.map((p) => ({ id: p.id, name: p.name, kind: p.kind, accounts: accounts.get(p.id) ?? [] })),
  };
}

/* ---------- browser sign-in (OAuth) ---------- */

type Session = {
  id: string;
  provider: string;
  proc: ChildProcessWithoutNullStreams;
  out: string;
  status: HermesLogin["status"];
  error: string | null;
  timer: ReturnType<typeof setTimeout>;
};
const sessions = new Map<string, Session>();

function view(s: Session): HermesLogin {
  const text = s.out.replace(ANSI, "");
  const urls = text.match(/https:\/\/[^\s"'<>│]+/g) ?? [];
  const url = urls.find((u) => /user_code=|oauth|device/.test(u)) ?? urls[0] ?? null;
  const code = text.match(/\b[A-Z0-9]{4}-[A-Z0-9]{4}\b/)?.[0] ?? null;
  return { id: s.id, provider: s.provider, status: s.status, url, code, needsCode: /paste it below|authorization code:/i.test(text) && s.status === "pending", error: s.error };
}

export function startLogin(provider: string, label?: string): HermesLogin {
  const p = known(provider);
  if (p.kind !== "oauth") throw new AppError(400, "input.invalid", `${p.name} connects with an API key, not a browser sign-in.`);
  if (label && !LABEL.test(label)) throw new AppError(400, "input.invalid", "Use letters, numbers, spaces, dots, dashes or @ in the account name.");
  for (const s of sessions.values()) if (s.provider === provider && s.status === "pending") return view(s);
  const proc = spawn(env().hermesBin, ["auth", "add", provider, "--type", "oauth", "--no-browser", ...(label ? ["--label", label] : [])], { env: childEnv(), stdio: ["pipe", "pipe", "pipe"] });
  const s: Session = { id: newId(), provider, proc, out: "", status: "pending", error: null, timer: setTimeout(() => proc.kill(), 600_000) };
  sessions.set(s.id, s);
  proc.stdout.on("data", (d) => (s.out += d));
  proc.stderr.on("data", (d) => (s.out += d));
  proc.on("error", () => {
    s.status = "failed";
    s.error = "The hermes command was not found on this server.";
  });
  proc.on("close", (code) => {
    clearTimeout(s.timer);
    if (s.status === "pending") {
      s.status = code === 0 ? "done" : "failed";
      if (code !== 0) s.error = s.out.replace(ANSI, "").trim().split("\n").filter(Boolean).slice(-1)[0] ?? "The sign-in did not finish.";
    }
    log("hermes.login_closed", { provider, code });
    if (s.status === "done") void restartGateway();
    setTimeout(() => sessions.delete(s.id), 600_000);
  });
  return view(s);
}

function sessionOf(id: string) {
  const s = sessions.get(id);
  if (!s) throw notFound("Sign-in");
  return s;
}

export async function loginState(id: string) {
  const s = sessionOf(id);
  // A freshly started process needs a moment to print its link.
  for (let i = 0; i < 20 && s.status === "pending" && !view(s).url; i++) await new Promise((r) => setTimeout(r, 250));
  return view(s);
}

export function sendLoginCode(id: string, code: string) {
  const s = sessionOf(id);
  if (s.status !== "pending") throw new AppError(409, "hermes.login_closed", "This sign-in is already finished.");
  s.proc.stdin.write(`${code.trim()}\n`);
  return view(s);
}

export function cancelLogin(id: string) {
  const s = sessions.get(id);
  if (!s) return;
  s.status = "failed";
  s.error = "Canceled.";
  s.proc.kill();
}

/* ---------- API-key accounts (Gemini and similar) ---------- */

export async function addApiKeyAccount(provider: string, label: string, apiKey: string) {
  const p = known(provider);
  if (p.kind !== "api_key") throw new AppError(400, "input.invalid", `${p.name} signs in with a browser, not an API key.`);
  if (!LABEL.test(label)) throw new AppError(400, "input.invalid", "Use letters, numbers, spaces, dots, dashes or @ in the account name.");
  const existing = (await accountsByProvider()).get(provider) ?? [];
  if (existing.some((a) => a.label === label)) throw new AppError(409, "hermes.duplicate", "An account with this name already exists.");
  const r = await run(["auth", "add", provider, "--type", "api-key", "--label", label, "--api-key", apiKey]);
  if (r.code !== 0) throw new AppError(502, "hermes.failed", r.out.split("\n").slice(-1)[0] || "Hermes did not accept the key.");
  await restartGateway();
}

export async function removeAccount(provider: string, index: number) {
  known(provider);
  const r = await run(["auth", "remove", provider, String(index)]);
  if (r.code !== 0) throw new AppError(502, "hermes.failed", r.out.split("\n").slice(-1)[0] || "Hermes could not remove the account.");
  await restartGateway();
}

export async function hermesUse(provider: string, model?: string) {
  known(provider);
  const a = await run(["config", "set", "model.provider", provider]);
  if (a.code !== 0) throw new AppError(502, "hermes.failed", a.out || "Hermes did not accept the provider.");
  if (model?.trim()) {
    const b = await run(["config", "set", "model.default", model.trim()]);
    if (b.code !== 0) throw new AppError(502, "hermes.failed", b.out || "Hermes did not accept the model.");
  }
  await restartGateway();
}

/** The gateway reads its provider when it starts, so a change needs a restart. A root-owned systemd path unit watches this file. */
export async function restartGateway() {
  const f = env().hermesRestartFile;
  if (f) await writeFile(f, new Date().toISOString());
}
