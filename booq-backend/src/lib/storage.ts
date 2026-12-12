import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { env } from "./env.ts";
import { newId } from "./http.ts";

const MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  json: "application/json",
  mp4: "video/mp4",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

const root = () => resolve(process.cwd(), env().storageDir);

/** Keys are `<uuid>.<ext>` only, so a key can never climb out of the storage folder. */
export const validKey = (key: string) => /^[0-9a-f-]{36}\.[a-z0-9]{2,5}$/.test(key);

export async function saveFile(bytes: Uint8Array | ArrayBuffer, ext: string): Promise<{ key: string; size: number }> {
  const key = `${newId()}.${ext}`;
  await mkdir(root(), { recursive: true });
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  await Bun.write(join(root(), key), data);
  return { key, size: data.byteLength };
}

export function fileResponse(key: string, request: Request): Response {
  if (!validKey(key)) return new Response(null, { status: 404 });
  const file = Bun.file(join(root(), key));
  const ext = key.split(".").pop() ?? "";
  const type = MIME[ext] ?? "application/octet-stream";
  return new Response(file, { headers: { "content-type": type, "cache-control": "private, max-age=3600", "accept-ranges": "bytes" } });
}

export const mimeOf = (ext: string) => MIME[ext] ?? "application/octet-stream";

export const sizeLabel = (bytes: number) =>
  bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
