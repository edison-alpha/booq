import type { AnyElysia } from "elysia";
import { z } from "zod";
import type { Folder, ProjectDoc, Space } from "@booq/api-types";
import { invalid } from "../lib/errors.ts";
import { iso, newId, noContent, parse } from "../lib/http.ts";
import { guarded, one, q } from "./kit.ts";
import { placement } from "./projects.ts";

const Color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #3b82f6.");

const spaceDto = (r: { id: string; name: string; color: string; icon: string; position: number }): Space => ({ id: r.id, name: r.name, color: r.color, icon: r.icon ?? "", position: Number(r.position) });
const SPACE_COLS = "id, name, color, icon, position";
const folderDto = (r: { id: string; space_id: string; name: string; position: number }): Folder => ({ id: r.id, spaceId: r.space_id, name: r.name, position: Number(r.position) });

type DocRow = { id: string; project_id: string | null; space_id: string | null; folder_id: string | null; title: string; body: string; author_name: string; created_at: string | Date; updated_at: string | Date };
const docDto = (r: DocRow): ProjectDoc => ({ id: r.id, projectId: r.project_id, spaceId: r.space_id, folderId: r.folder_id, title: r.title, body: r.body, author: r.author_name, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at) });
const DOC_COLS = "id, project_id, space_id, folder_id, title, body, author_name, created_at, updated_at";

/** Spaces hold folders, lists and docs, the way the sidebar groups them. */
export function spaceRoutes(app: AnyElysia) {
  app.get(
    "/spaces",
    guarded(async (_c, a) => {
      const spaces = await q<any>(`select ${SPACE_COLS} from spaces where workspace_id = $1 order by position, created_at`, [a.workspaceId]);
      const folders = await q<any>("select id, space_id, name, position from folders where workspace_id = $1 order by position, created_at", [a.workspaceId]);
      return { spaces: spaces.map(spaceDto), folders: folders.map(folderDto) };
    }),
  );

  app.post(
    "/spaces",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ name: z.string().trim().min(1, "A space needs a name.").max(60), color: Color.default("#3b82f6"), icon: z.string().max(30).default("") }), body);
        const [n] = await q<{ p: number }>("select coalesce(max(position), 0) + 1 as p from spaces where workspace_id = $1", [a.workspaceId]);
        const id = newId();
        await q("insert into spaces (id, workspace_id, name, color, icon, position) values ($1,$2,$3,$4,$5,$6)", [id, a.workspaceId, v.name, v.color, v.icon, n!.p]);
        return spaceDto(await one<any>(`select ${SPACE_COLS} from spaces where id = $1`, [id], "Space"));
      },
      "Editor",
      "create spaces",
    ),
  );

  app.patch(
    "/spaces/:id",
    guarded(
      async ({ params, body }, a) => {
        await one("select id from spaces where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Space");
        const v = parse(z.object({ name: z.string().trim().min(1).max(60).optional(), color: Color.optional(), icon: z.string().max(30).optional() }), body);
        await q("update spaces set name = coalesce($2, name), color = coalesce($3, color), icon = coalesce($4, icon) where id = $1", [params.id, v.name ?? null, v.color ?? null, v.icon ?? null]);
        return spaceDto(await one<any>(`select ${SPACE_COLS} from spaces where id = $1`, [params.id], "Space"));
      },
      "Editor",
      "edit spaces",
    ),
  );

  app.delete(
    "/spaces/:id",
    guarded(
      async ({ params }, a) => {
        await one("select id from spaces where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Space");
        // Lists and docs stay; they go to "No space". Folders go with their space.
        await q("delete from spaces where id = $1", [params.id]);
        return noContent();
      },
      "Admin",
      "delete spaces",
    ),
  );

  app.post(
    "/folders",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ spaceId: z.string(), name: z.string().trim().min(1, "A folder needs a name.").max(60) }), body);
        await one("select id from spaces where id = $1 and workspace_id = $2", [v.spaceId, a.workspaceId], "Space");
        const [n] = await q<{ p: number }>("select coalesce(max(position), 0) + 1 as p from folders where space_id = $1", [v.spaceId]);
        const id = newId();
        await q("insert into folders (id, workspace_id, space_id, name, position) values ($1,$2,$3,$4,$5)", [id, a.workspaceId, v.spaceId, v.name, n!.p]);
        return folderDto(await one<any>("select id, space_id, name, position from folders where id = $1", [id], "Folder"));
      },
      "Editor",
      "create folders",
    ),
  );

  app.patch(
    "/folders/:id",
    guarded(
      async ({ params, body }, a) => {
        await one("select id from folders where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Folder");
        const v = parse(z.object({ name: z.string().trim().min(1).max(60) }), body);
        await q("update folders set name = $2 where id = $1", [params.id, v.name]);
        return folderDto(await one<any>("select id, space_id, name, position from folders where id = $1", [params.id], "Folder"));
      },
      "Editor",
      "edit folders",
    ),
  );

  app.delete(
    "/folders/:id",
    guarded(
      async ({ params }, a) => {
        const f = await one<{ id: string; space_id: string }>("select id, space_id from folders where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Folder");
        // Its lists and docs move up to the space.
        await q("update projects set folder_id = null, space_id = $2 where folder_id = $1", [f.id, f.space_id]);
        await q("update project_docs set folder_id = null, space_id = $2 where folder_id = $1", [f.id, f.space_id]);
        await q("delete from folders where id = $1", [f.id]);
        return noContent();
      },
      "Editor",
      "delete folders",
    ),
  );

  /* ---------- docs of the workspace ---------- */
  app.get(
    "/docs",
    guarded(async (_c, a) => {
      const rows = await q<DocRow>(`select ${DOC_COLS} from project_docs where workspace_id = $1 order by updated_at desc limit 500`, [a.workspaceId]);
      return { data: rows.map((r) => docDto({ ...r, body: "" })), nextCursor: null };
    }),
  );

  app.get(
    "/docs/:id",
    guarded(async ({ params }, a) => docDto(await one<DocRow>(`select ${DOC_COLS} from project_docs where id = $1 and workspace_id = $2`, [params.id, a.workspaceId], "Doc"))),
  );

  app.post(
    "/docs",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ title: z.string().trim().min(1, "A doc needs a title.").max(160), body: z.string().max(100_000).default(""), spaceId: z.string().nullable().optional(), folderId: z.string().nullable().optional() }), body);
        if (v.spaceId === undefined && v.folderId === undefined) throw invalid("Say which space or folder the doc belongs to.");
        const place = await placement(a.workspaceId, v.spaceId, v.folderId);
        const id = newId();
        await q("insert into project_docs (id, project_id, workspace_id, space_id, folder_id, title, body, author_name) values ($1,null,$2,$3,$4,$5,$6,$7)", [id, a.workspaceId, place.spaceId, place.folderId, v.title, v.body, a.user.name]);
        return docDto(await one<DocRow>(`select ${DOC_COLS} from project_docs where id = $1`, [id], "Doc"));
      },
      "Editor",
      "write docs",
    ),
  );
}
