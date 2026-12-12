import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import type { HermesAccount, HermesLogin, HermesSkill, HermesSkillHit, HermesStatus } from "@booq/api-types";
import { db } from "./db/client.ts";
import { env } from "./env.ts";
import { AppError, notFound } from "./errors.ts";
import { brandDocText } from "./brand-docs.ts";
import { newId } from "./http.ts";
import { log } from "./log.ts";

/** Providers the app can connect to Hermes. OAuth ones sign in in the browser, API-key ones store a pooled key. */
export const HERMES_PROVIDERS = [
  { id: "nous", name: "Nous Portal", kind: "oauth" },
  { id: "openai-codex", name: "ChatGPT (Codex)", kind: "oauth" },
  { id: "anthropic", name: "Claude Pro or Max", kind: "oauth" },
  { id: "muse-code", name: "Muse Spark (Meta)", kind: "oauth", warning: "Unofficial plugin. Meta may refuse requests from Hermes or suspend the account used to sign in." },
  { id: "gemini", name: "Gemini", kind: "api_key" },
  { id: "custom", name: "Custom endpoint", kind: "endpoint" },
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
    const p = spawn(env().hermesBin, args, { env: childEnv(), cwd: tmpdir(), stdio: ["ignore", "pipe", "pipe"] });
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
export async function accountsByProvider(): Promise<Map<string, HermesAccount[]>> {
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
    const bad = /auth failed|\(401\)|\(403\)|re-auth/i.test(line);
    if (row && cur) out.get(cur)!.push({ index: Number(row[1]), label: row[2]!, type: row[3] === "oauth" ? "oauth" : "api_key", ...(bad ? { problem: "The provider rejected this credential. Remove it and add a valid one." } : {}) });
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
  const [prov, model, base, accounts] = await Promise.all([run(["config", "get", "model.provider"]), run(["config", "get", "model.default"]), run(["config", "get", "model.base_url"]), accountsByProvider()]);
  const clean = (r: { code: number; out: string }) => (r.code === 0 && r.out && !/\n/.test(r.out) ? r.out : null);
  return {
    gateway,
    provider: clean(prov),
    model: clean(model),
    baseUrl: clean(prov) === "custom" ? clean(base) : null,
    providers: HERMES_PROVIDERS.map((p) => ({ id: p.id, name: p.name, kind: p.kind, ...("warning" in p ? { warning: p.warning } : {}), accounts: accounts.get(p.id) ?? [] })),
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
  const code = text.match(/\b[A-Z0-9]{4,5}-[A-Z0-9]{4,5}\b/)?.[0] ?? null;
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

/** Points the agent at any OpenAI-compatible endpoint with its own key. Hermes keeps the key in its own config on the server. */
export async function useEndpoint(baseUrl: string, apiKey: string | undefined, model: string) {
  let u: URL;
  try {
    u = new URL(baseUrl);
  } catch {
    throw new AppError(400, "input.invalid", "Enter the full base URL, for example https://api.example.com/v1.");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new AppError(400, "input.invalid", "The base URL must start with https:// or http://.");
  const url = u.toString().replace(/\/$/, "");
  for (const [k, v] of [["model.provider", "custom"], ["model.base_url", url], ["model.default", model], ...(apiKey ? [["model.api_key", apiKey]] : [])] as const) {
    const r = await run(["config", "set", k, v]);
    if (r.code !== 0) throw new AppError(502, "hermes.failed", `Hermes did not accept ${k.replace("model.", "the ")}.`);
  }
  await restartGateway();
}

/** The custom endpoint the agent is set to use, so other features (images) can reuse the same service and key. */
export async function endpointConfig(): Promise<{ baseUrl: string; apiKey: string } | null> {
  const [prov, base, key] = await Promise.all([run(["config", "get", "model.provider"]), run(["config", "get", "model.base_url"]), run(["config", "get", "model.api_key"])]);
  if (prov.out !== "custom" || !base.out || /\n/.test(base.out)) return null;
  return { baseUrl: base.out.replace(/\/$/, ""), apiKey: key.code === 0 && !/\n/.test(key.out) ? key.out : "" };
}

export type OneShotUsage = { text: string; costUsd: number; tokensIn: number; tokensOut: number };

const SKILL_NAME = /^[\w.-]{1,64}$/;

/**
 * One prompt through a chosen Hermes provider and model, for writing tasks.
 * Only a harmless toolset is enabled (plus vision or image generation when asked), so the model cannot touch the server.
 * Skills are preloaded as instructions. The cost Hermes reports is returned so it counts against the workspace budget.
 */
export async function oneShotFull(provider: string, model: string, prompt: string, o: { timeoutMs?: number; tools?: string; skills?: string[] } = {}): Promise<OneShotUsage> {
  known(provider);
  const m = model || FALLBACK_MODEL[provider] || "";
  const skills = (o.skills ?? []).filter((s) => SKILL_NAME.test(s));
  const usageFile = join(tmpdir(), `booq-usage-${newId()}.json`);
  const args = ["-z", prompt, "--provider", provider, ...(m ? ["-m", m] : []), "-t", o.tools ?? "tts", ...(skills.length ? ["-s", skills.join(",")] : []), "--usage-file", usageFile];
  const r = await run(args, o.timeoutMs ?? 240_000);
  const usage = JSON.parse(await readFile(usageFile, "utf8").catch(() => "{}")) as { estimated_cost_usd?: number; input_tokens?: number; output_tokens?: number };
  await rm(usageFile, { force: true });
  if (r.code === 127) throw new AppError(503, "provider.not_configured", r.out);
  if (r.code !== 0 || !r.out) throw new AppError(502, "provider.failed", `${find(provider)?.name ?? provider} did not answer: ${r.out.split("\n").slice(-1)[0] || "no reply"}`);
  if (/^(Error|HTTP \d{3})\b/.test(r.out) || /^Provider said: /m.test(r.out)) throw new AppError(502, "provider.failed", `${find(provider)?.name ?? provider} could not answer: ${r.out.slice(0, 160)}`);
  return { text: r.out, costUsd: usage.estimated_cost_usd ?? 0, tokensIn: usage.input_tokens ?? 0, tokensOut: usage.output_tokens ?? 0 };
}

/* ---------- skills ---------- */

const skillsDir = () => join(resolve(env().hermesHome ?? join(homedir(), ".hermes")), "skills");

/** Reads the name and description from the frontmatter of a SKILL.md. */
function frontmatter(text: string): { name?: string; description?: string } {
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
  const pick = (k: string) => block.match(new RegExp(`^${k}:\\s*(.+)$`, "m"))?.[1]?.trim().replace(/^["']|["']$/g, "");
  return { name: pick("name"), description: pick("description") };
}

/** Every skill Hermes has, read from its skills folder. Hub installs are the ones that can be removed again. */
export async function installedSkills(): Promise<HermesSkill[]> {
  const root = skillsDir();
  const lock = JSON.parse(await readFile(join(root, ".hub", "lock.json"), "utf8").catch(() => "{}")) as { installed?: Record<string, { source?: string }> };
  const hub = new Set(Object.entries(lock.installed ?? {}).filter(([, v]) => v.source && v.source !== "official").map(([k]) => k));
  const out: HermesSkill[] = [];
  const walk = async (dir: string, depth: number) => {
    for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (!e.isDirectory() || e.name.startsWith(".")) continue;
      const p = join(dir, e.name);
      const md = await readFile(join(p, "SKILL.md"), "utf8").catch(() => null);
      if (md !== null) {
        const f = frontmatter(md);
        const name = f.name ?? e.name;
        if (SKILL_NAME.test(name)) out.push({ name, description: (f.description ?? "").slice(0, 240), category: relative(root, dir).split(sep)[0] || "other", removable: hub.has(name) || relative(root, dir).split(sep)[0] === "custom" });
      } else if (depth < 3) await walk(p, depth + 1);
    }
  };
  await walk(root, 0);
  return out.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

export async function searchSkills(query: string): Promise<HermesSkillHit[]> {
  const r = await run(["skills", "search", query, "--json", "--limit", "20"], 60_000);
  const start = r.out.indexOf("[");
  if (r.code !== 0 || start < 0) throw new AppError(502, "hermes.failed", r.out.split("\n").slice(-1)[0] || "The skills search did not answer.");
  const rows = JSON.parse(r.out.slice(start)) as { name: string; identifier: string; description?: string; source?: string; trust_level?: string }[];
  return rows.map((x) => ({ name: x.name, identifier: x.identifier, description: x.description ?? "", source: x.source ?? "", trust: x.trust_level ?? "" }));
}

const SKILL_ID = /^[\w./:@-]{2,200}$/;

export async function installSkill(identifier: string) {
  if (!SKILL_ID.test(identifier) || identifier.includes("..")) throw new AppError(400, "input.invalid", "That skill identifier is not valid.");
  const r = await run(["skills", "install", identifier, "--yes"], 180_000);
  if (r.code !== 0 || /\b(blocked|failed|error)\b/i.test(r.out.split("\n").slice(-3).join(" "))) throw new AppError(502, "hermes.failed", `The skill was not installed: ${r.out.split("\n").slice(-1)[0] || "no reply"}`);
}

/** Saves a skill the team wrote as a SKILL.md file. It lives in the "custom" folder, so it can be removed again. */
export async function addCustomSkill(name: string, content: string) {
  if (!SKILL_NAME.test(name) || name.startsWith(".")) throw new AppError(400, "input.invalid", "Use letters, numbers, dots, dashes or underscores for the skill name.");
  if (content.trim().length < 20) throw new AppError(400, "input.invalid", "The skill file is empty. Write what Hermes should do, or upload a .md file.");
  if ((await installedSkills()).some((s) => s.name === name)) throw new AppError(409, "skill.exists", "A skill with this name already exists. Pick another name.");
  const body = content.replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, "").trim();
  const fm = frontmatter(content);
  const description = (fm.description ?? body.split("\n").find((l) => l.trim() && !l.startsWith("#"))?.trim() ?? name).replace(/["\n]/g, " ").slice(0, 200);
  const dir = join(skillsDir(), "custom", name);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "SKILL.md"), `---\nname: ${name}\ndescription: "${description}"\nversion: 1.0.0\n---\n\n${body}\n`);
}

export async function removeSkill(name: string) {
  if (!SKILL_NAME.test(name)) throw new AppError(400, "input.invalid", "That skill name is not valid.");
  const have = (await installedSkills()).find((s) => s.name === name);
  if (!have) throw notFound("Skill");
  if (!have.removable) throw new AppError(409, "skill.builtin", "Built-in skills cannot be removed.");
  if (have.category === "custom") {
    await rm(join(skillsDir(), "custom", name), { recursive: true, force: true });
    return;
  }
  const r = await run(["skills", "uninstall", name, "--yes"], 60_000);
  if (r.code !== 0) throw new AppError(502, "hermes.failed", r.out.split("\n").slice(-1)[0] || "The skill was not removed.");
}

/** Skills the workspace asked every AI task to load. */
export async function workspaceSkills(workspaceId: string): Promise<string[]> {
  const [r] = await (await db()).query<{ skills: string[] }>("select skills from workspaces where id = $1", [workspaceId]);
  return Array.isArray(r?.skills) ? r.skills : [];
}

/** The text of installed skills, for models that cannot load skills themselves (Claude API, the Hermes gateway). */
async function skillBodies(names: string[]): Promise<string[]> {
  const root = skillsDir();
  const out: string[] = [];
  const want = new Set(names);
  const walk = async (dir: string, depth: number) => {
    for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (!e.isDirectory() || e.name.startsWith(".")) continue;
      const p = join(dir, e.name);
      const md = await readFile(join(p, "SKILL.md"), "utf8").catch(() => null);
      if (md !== null) {
        const name = frontmatter(md).name ?? e.name;
        if (want.has(name)) out.push(`Skill "${name}":\n${md.replace(/^---[\s\S]*?---\s*/, "").slice(0, 5000)}`);
      } else if (depth < 3) await walk(p, depth + 1);
    }
  };
  await walk(root, 0);
  return out.slice(0, 4);
}

/** The text of the skills a workspace turned on, trimmed, for image models that cannot load skills. */
export async function workspaceSkillText(workspaceId: string, cap = 1500): Promise<string> {
  const names = await workspaceSkills(workspaceId);
  return names.length ? (await skillBodies(names)).join("\n\n").slice(0, cap) : "";
}

/**
 * The workspace's style reference: its brand voice, and, when the model cannot load skills on its own,
 * the text of the skills the workspace turned on. Added to every writing task so all output follows one style.
 */
export async function workspaceStyle(workspaceId: string, inlineSkills: boolean): Promise<string> {
  const [w] = await (await db()).query<{ brand_voice: string; skills: string[]; visual_style: string }>("select brand_voice, skills, visual_style from workspaces where id = $1", [workspaceId]);
  const parts: string[] = [];
  if (w?.brand_voice?.trim()) parts.push(`Workspace style guide (follow it in everything you write):\n${w.brand_voice.trim()}`);
  if (w?.visual_style?.trim()) parts.push(`Visual style of this workspace (every picture, storyboard visual and video move must follow it):\n${w.visual_style.trim()}`);
  const docs = await brandDocText(workspaceId);
  if (docs) parts.push(`Workspace documents (the product requirements, brand assets and brand kit of this workspace). Everything you write, plan or picture must agree with them; if they conflict with a request, follow the documents and say so:\n${docs}`);
  if (inlineSkills && Array.isArray(w?.skills) && w.skills.length) parts.push(...(await skillBodies(w.skills)));
  return parts.length ? `\n\n${parts.join("\n\n")}` : "";
}

/** Makes one picture with the image tool of a signed-in Hermes provider (ChatGPT image generation). */
export async function hermesImage(provider: string, prompt: string, skills: string[] = []): Promise<{ bytes: Uint8Array; costUsd: number }> {
  const follow = skills.length ? " First apply the loaded skills: characters, colours and look must match what they describe, and the picture prompt you send to the tool must spell those details out." : "";
  const r = await oneShotFull(provider, "", `Use the image generation tool once to make this picture, portrait orientation: ${prompt}${follow}\nWhen it is saved, reply with only the file path.`, { tools: "image_gen", skills });
  const path = r.text.match(/(?:MEDIA:)?(\/[^\s"']+\.(?:png|jpe?g|webp))/i)?.[1];
  const home = resolve(env().hermesHome ?? join(homedir(), ".hermes"));
  if (!path || !resolve(path).startsWith(home + sep)) throw new AppError(502, "render.provider_failed", "The image tool did not return a picture. Try again.");
  const bytes = await readFile(resolve(path)).catch(() => {
    throw new AppError(502, "render.provider_failed", "The picture could not be read back.");
  });
  return { bytes: new Uint8Array(bytes), costUsd: r.costUsd };
}

/** Every model the saved custom endpoint serves. */
export async function endpointModels(): Promise<{ baseUrl: string; ids: string[] } | null> {
  const ep = await endpointConfig();
  if (!ep) return null;
  const res = await fetch(`${ep.baseUrl}/models`, { headers: ep.apiKey ? { authorization: `Bearer ${ep.apiKey}` } : {}, signal: AbortSignal.timeout(15_000) }).catch(() => null);
  const body = res?.ok ? ((await res.json().catch(() => null)) as { data?: { id?: string }[] } | null) : null;
  return { baseUrl: ep.baseUrl, ids: (body?.data ?? []).map((m) => m.id).filter((x): x is string => typeof x === "string") };
}

/** A model each provider certainly serves, used when switching to it and the saved model belongs to another provider. */
const FALLBACK_MODEL: Record<string, string> = { gemini: "gemini-2.5-flash", "muse-code": "muse-spark-1.3", "openai-codex": "gpt-6-luna" };

export async function hermesUse(provider: string, model?: string) {
  known(provider);
  if (provider === "custom") throw new AppError(400, "input.invalid", "Save the custom endpoint with its base URL and key instead.");
  const a = await run(["config", "set", "model.provider", provider]);
  if (a.code !== 0) throw new AppError(502, "hermes.failed", a.out || "Hermes did not accept the provider.");
  await run(["config", "set", "model.base_url", ""]);
  const want = model?.trim() || FALLBACK_MODEL[provider];
  if (want) {
    const b = await run(["config", "set", "model.default", want]);
    if (b.code !== 0) throw new AppError(502, "hermes.failed", b.out || "Hermes did not accept the model.");
  }
  await restartGateway();
}

/** The gateway reads its provider when it starts, so a change needs a restart. A root-owned systemd path unit watches this file. */
export async function restartGateway() {
  const f = env().hermesRestartFile;
  if (f) await writeFile(f, new Date().toISOString());
}
