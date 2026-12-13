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
  jpeg: "image/jpeg",
  gif: "image/gif",
  svg: "image/svg+xml",
  mov: "video/quicktime",
  webm: "video/webm",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
  md: "text/plain; charset=utf-8",
  csv: "text/plain; charset=utf-8",
  html: "text/plain; charset=utf-8",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip",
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

/** Pass `download` to make the browser save the file under that name instead of opening it. */
export function fileResponse(key: string, request: Request, download?: string | null): Response {
  if (!validKey(key)) return new Response(null, { status: 404 });
  const file = Bun.file(join(root(), key));
  const ext = key.split(".").pop() ?? "";
  const type = MIME[ext] ?? "application/octet-stream";
  // The sandbox keeps a script inside an uploaded SVG from running on this origin.
  const headers = { "content-type": type, "cache-control": "private, max-age=3600", "accept-ranges": "bytes", "x-content-type-options": "nosniff", ...(ext === "svg" ? { "content-security-policy": "sandbox" } : {}), ...(download ? { "content-disposition": attachment(download) } : {}) };
  // Players seek by asking for a byte range.
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (m && (m[1] || m[2])) {
    const size = file.size;
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    return new Response(file.slice(start, end + 1), { status: 206, headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) } });
  }
  return new Response(file, { headers });
}

const attachment = (name: string) => {
  const clean = name.replace(/[\u0000-\u001f\u007f"\\/]/g, "_").slice(0, 200) || "file";
  return `attachment; filename="${clean.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(clean)}`;
};

export const mimeOf = (ext: string) => MIME[ext] ?? "application/octet-stream";

export const sizeLabel = (bytes: number) =>
  bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
