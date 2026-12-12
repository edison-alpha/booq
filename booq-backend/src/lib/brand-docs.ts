import { extractText, getDocumentProxy } from "unpdf";
import { DOC_KINDS, type DocKind, type WorkspaceDoc } from "@booq/api-types";
import { db } from "./db/client.ts";
import { AppError } from "./errors.ts";
import { newId } from "./http.ts";

export const MAX_PDF_BYTES = 8 * 1024 * 1024;
const MAX_CHARS = 60_000;
const LABEL: Record<DocKind, string> = { prd: "Product requirements (PRD)", brand_assets: "Brand assets", brand_kit: "Brand kit" };

type Row = { id: string; kind: DocKind; name: string; source: "md" | "pdf"; chars: number; created_at: string | Date };
const dto = (r: Row): WorkspaceDoc => ({ id: r.id, kind: r.kind, name: r.name, source: r.source, chars: Number(r.chars), createdAt: new Date(r.created_at).toISOString() });

export async function listDocs(workspaceId: string): Promise<WorkspaceDoc[]> {
  const rows = await (await db()).query<Row>("select id, kind, name, source, length(content) as chars, created_at from workspace_docs where workspace_id = $1 order by created_at", [workspaceId]);
  return rows.map(dto);
}

/** Plain text of a PDF, page by page. Scanned PDFs without a text layer give nothing. */
export async function pdfText(base64: string): Promise<string> {
  const bytes = Uint8Array.from(Buffer.from(base64, "base64"));
  if (bytes.length > MAX_PDF_BYTES) throw new AppError(413, "input.too_large", "That PDF is over 8 MB.");
  if (String.fromCharCode(...bytes.slice(0, 4)) !== "%PDF") throw new AppError(400, "input.invalid", "That file is not a PDF.");
  try {
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: true });
    return text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  } catch {
    throw new AppError(400, "input.invalid", "That PDF could not be read. Export it again, or upload it as .md.");
  }
}

export async function addDoc(workspaceId: string, v: { kind: DocKind; name: string; source: "md" | "pdf"; text: string }): Promise<WorkspaceDoc[]> {
  if (!DOC_KINDS.includes(v.kind)) throw new AppError(400, "input.invalid", "Unknown document type.");
  const text = v.text.trim();
  if (text.length < 20) throw new AppError(400, "input.invalid", v.source === "pdf" ? "No text was found in that PDF. It may be scanned images; upload it as .md instead." : "The document is too short to be useful.");
  await (await db()).query("insert into workspace_docs (id, workspace_id, kind, name, content, source) values ($1,$2,$3,$4,$5,$6)", [newId(), workspaceId, v.kind, v.name.trim().slice(0, 120) || "Untitled", text.slice(0, MAX_CHARS), v.source]);
  return listDocs(workspaceId);
}

export async function removeDoc(workspaceId: string, id: string) {
  const r = await (await db()).query("delete from workspace_docs where id = $1 and workspace_id = $2 returning id", [id, workspaceId]);
  if (!r.length) throw new AppError(404, "not_found", "Document not found.");
}

/** What the AI reads: every document, each trimmed, within one shared budget. */
export async function brandDocText(workspaceId: string, cap = 9000, kinds: readonly DocKind[] = DOC_KINDS): Promise<string> {
  const rows = await (await db()).query<{ kind: DocKind; name: string; content: string }>("select kind, name, content from workspace_docs where workspace_id = $1 and kind = any($2::text[]) order by created_at", [workspaceId, [...kinds]]);
  if (!rows.length) return "";
  const per = Math.max(800, Math.floor(cap / rows.length));
  return rows.map((d) => `${LABEL[d.kind]}, "${d.name}":\n${d.content.slice(0, per)}`).join("\n\n");
}
