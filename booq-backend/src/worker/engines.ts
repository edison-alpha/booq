import { AppError } from "../lib/errors.ts";

export type ShotRequest = { jobId: string; shortId: string; workspaceId: string; engine: string; panels: unknown[] };

/**
 * Video engines (Kling, Veo, Seedance) plug in here, one adapter per engine id.
 * None is connected yet, so a render stops with a clear reason instead of producing a fake video.
 */
const ADAPTERS: Record<string, (r: ShotRequest) => Promise<void>> = {};

export async function renderShots(r: ShotRequest): Promise<void> {
  const adapter = ADAPTERS[r.engine];
  if (!adapter) throw new AppError(503, "render.engine_not_configured", `The ${r.engine} video engine is not connected on the server yet, so shots cannot be rendered.`);
  await adapter(r);
}
