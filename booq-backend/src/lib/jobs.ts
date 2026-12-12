import type { JobStep, JobType } from "@booq/api-types";
import { db } from "./db/client.ts";
import { conflict } from "./errors.ts";
import { newId } from "./http.ts";
import { nextDisplay } from "../routes/kit.ts";
import { latestScript } from "../routes/shorts.ts";

export const VIDEO_STEPS = ["Script", "Voice-over", "Scenes and shots", "Render", "Caption", "Publish"] as const;

/** The steps a job shows in the Jobs page, by type. */
export function stepsFor(type: JobType): string[] {
  switch (type) {
    case "create_video":
    case "re_render":
      return [...VIDEO_STEPS];
    case "voice_over":
      return ["Voice-over"];
    case "script_generate":
      return ["Script"];
    case "publish":
      return ["Publish"];
    case "captions":
      return ["Caption"];
    case "thumbnail":
      return ["Thumbnail"];
    case "research":
      return ["Research"];
    case "inbox_sync":
      return ["Inbox sync"];
    case "export":
      return ["Export"];
  }
}

export const freshSteps = (type: JobType): JobStep[] =>
  stepsFor(type).map((name) => ({ name, status: "pending", detail: "", duration: null }));

export type Payload = {
  scope?: string;
  instruction?: string;
  [k: string]: unknown;
};

export async function enqueue(a: {
  workspaceId: string;
  type: JobType;
  shortId: string | null;
  requestedBy: "user" | "agent" | "automation" | "api";
  owner: string;
  payload?: Payload;
}): Promise<string> {
  const d = await db();
  const id = newId();
  const display = await nextDisplay(a.workspaceId, "job");
  const steps = freshSteps(a.type);
  await d.tx(async (t) => {
    await t.query(
      `insert into jobs (id, workspace_id, display_id, type, status, short_id, current_step, requested_by, payload, steps, owner)
       values ($1,$2,$3,$4,'queued',$5,'Queued',$6,$7,$8,$9)`,
      [id, a.workspaceId, display, a.type, a.shortId, a.requestedBy, JSON.stringify(a.payload ?? {}), JSON.stringify(steps), a.owner],
    );
    await t.query("insert into job_revisions (id, job_id, version, instruction, author, status) values ($1,$2,'v1',$3,$4,'Original')", [
      newId(),
      id,
      a.type === "create_video" ? "First version created from the Script Studio flow." : "First version.",
      a.owner,
    ]);
    await t.query("insert into job_logs (job_id, text) values ($1,'Job created')", [id]);
    if (a.shortId && (a.type === "create_video" || a.type === "re_render"))
      await t.query(
        `update shorts set current_job_id = $2, updated_at = now(),
           stage = case when stage in ('Ideas','Scripting','Needs revision') then 'Producing' else stage end
         where id = $1`,
        [a.shortId, id],
      );
  });
  return id;
}

export async function log(jobId: string, text: string) {
  await (await db()).query("insert into job_logs (job_id, text) values ($1,$2)", [jobId, text]);
}

/** Throws if the storyboard is not approved, the one thing a render must start from. A voice is optional. */
export async function assertReadyToProduce(shortId: string) {
  const d = await db();
  const [b] = await d.query<{ status: string }>("select status from storyboards where short_id = $1 and version > 0", [shortId]);
  if (b?.status !== "approved")
    throw conflict("storyboard.not_approved", "Approve the storyboard first. Video is rendered from an approved storyboard.");
  const [sb] = await d.query<{ panels: { narration: string; keyframeAssetId?: string | null }[] }>("select panels from storyboards where short_id = $1", [shortId]);
  const script = await latestScript(shortId);
  const bald = (sb?.panels ?? []).findIndex((x) => !x.keyframeAssetId);
  if (bald >= 0) throw conflict("storyboard.no_pictures", `Panel ${bald + 1} of the storyboard has no picture. Make a new storyboard version, add the pictures, and approve it again.`);
  const count = (t: string) => t.split(/\s+/).filter(Boolean).length;
  const planned = (sb?.panels ?? []).reduce((n, x) => n + count(x.narration), 0);
  const written = (script?.beats ?? []).reduce((n, x) => n + count(x.text), 0);
  if (written && Math.abs(planned - written) / written > 0.25)
    throw conflict("storyboard.stale", `The storyboard covers ${planned} words but the script has ${written}. Plan the storyboard again so every line of the script has a picture.`);
}
