"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  AudioPlan,
  CreateReferenceInput,
  CreateSfxInput,
  Page,
  ProducePlan,
  Reference,
  Storyboard,
  StoryboardPanel,
  UpdateAudioInput,
  VideoEngine,
  Voice,
} from "./types";

const post = <T>(path: string, body?: unknown, method = "POST") =>
  api<T>(path, {
    method,
    headers: { "idempotency-key": crypto.randomUUID() },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

/* ---------- storyboard ---------- */

const boardKey = (id: string) => ["storyboard", id] as const;

export const useStoryboard = (shortId: string) =>
  useQuery({
    queryKey: boardKey(shortId),
    queryFn: () => api<Storyboard>(`/shorts/${shortId}/storyboard`),
  });

/** One mutation per storyboard action; each returns the updated board and writes it to the cache. */
function useBoardAction<I>(shortId: string, run: (input: I) => Promise<Storyboard>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (b) => qc.setQueryData(boardKey(shortId), b),
  });
}

export function useGenerateStoryboard(shortId: string) {
  const qc = useQueryClient();
  const base = useBoardAction<string | undefined>(shortId, (ai) =>
    post(`/shorts/${shortId}/storyboard/generate`, { ai }),
  );
  // The server starts the pictures right after planning, so follow them.
  return {
    ...base,
    mutate: ((v, o) =>
      base.mutate(v, {
        ...o,
        onSuccess: (...args) => {
          void qc.invalidateQueries({ queryKey: ["picture-status", shortId] });
          void qc.invalidateQueries({ queryKey: ["produce", shortId] });
          o?.onSuccess?.(...args);
        },
      })) as typeof base.mutate,
  };
}
export const useSaveStoryboard = (shortId: string) =>
  useBoardAction<StoryboardPanel[]>(shortId, (panels) =>
    post(`/shorts/${shortId}/storyboard`, { panels }, "PUT"),
  );
export const useSubmitStoryboard = (shortId: string) =>
  useBoardAction<void>(shortId, () => post(`/shorts/${shortId}/storyboard/submit-review`));
export const useApproveStoryboard = (shortId: string) =>
  useBoardAction<void>(shortId, () => post(`/shorts/${shortId}/storyboard/approve`));
export const useNewStoryboardVersion = (shortId: string) =>
  useBoardAction<void>(shortId, () => post(`/shorts/${shortId}/storyboard/new-version`));
export const useStoryboardNote = (shortId: string) =>
  useBoardAction<string>(shortId, (text) => post(`/shorts/${shortId}/storyboard/notes`, { text }));
export const useMakeKeyframe = (shortId: string) =>
  useBoardAction<{ panelId: string; model?: string }>(shortId, (v) =>
    post(`/shorts/${shortId}/storyboard/panels/${v.panelId}/keyframe`, { model: v.model }),
  );
export type PictureStatus = {
  running: boolean;
  pending: string[];
  done: number;
  total: number;
  error: string | null;
};

/** Follows the background run that makes every missing picture, and refreshes the board as pictures arrive. */
export function usePictureStatus(shortId: string) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["picture-status", shortId],
    queryFn: () => api<PictureStatus>(`/shorts/${shortId}/storyboard/keyframes/status`),
    refetchInterval: (s) => (s.state.data?.running ? 2000 : false),
  });
  const seen = (q.data?.done ?? 0) + (q.data?.running ? 0 : 1);
  useEffect(() => {
    void qc.invalidateQueries({ queryKey: boardKey(shortId) });
  }, [seen, shortId, qc]);
  return q;
}
export const useMakeAllKeyframes = (shortId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (model?: string) =>
      post<PictureStatus>(`/shorts/${shortId}/storyboard/keyframes/all`, { model }),
    onSuccess: (s) => qc.setQueryData(["picture-status", shortId], s),
  });
};
export const usePickKeyframe = (shortId: string) =>
  useBoardAction<{ panelId: string; assetId: string }>(shortId, (v) =>
    post(
      `/shorts/${shortId}/storyboard/panels/${v.panelId}/keyframe`,
      { assetId: v.assetId },
      "PUT",
    ),
  );
export const useImageModels = () =>
  useQuery({
    queryKey: ["image-models"],
    queryFn: () =>
      api<{ data: { id: string; label: string; likely: boolean }[]; endpoint: string | null }>(
        "/images/models",
      ),
    staleTime: 5 * 60_000,
    retry: false,
  });
export const useRegeneratePanel = (shortId: string) =>
  useBoardAction<{ panelId: string; ai?: string }>(shortId, (v) =>
    post(`/shorts/${shortId}/storyboard/panels/${v.panelId}/regenerate`, { ai: v.ai }),
  );

/* ---------- references ---------- */

const refKey = (id: string) => ["references", id] as const;

export const useReferences = (shortId: string) =>
  useQuery({
    queryKey: refKey(shortId),
    queryFn: () => api<Page<Reference>>(`/shorts/${shortId}/references`),
  });

export function useReferenceActions(shortId: string) {
  const qc = useQueryClient();
  const done = () => {
    void qc.invalidateQueries({ queryKey: refKey(shortId) });
    void qc.invalidateQueries({ queryKey: ["assets"] });
  };
  return {
    add: useMutation({
      mutationFn: (v: CreateReferenceInput) => post<Reference>(`/shorts/${shortId}/references`, v),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: ({
        id,
        ...patch
      }: { id: string } & Partial<Pick<Reference, "panelIds" | "note">>) =>
        post<Reference>(`/references/${id}`, patch, "PATCH"),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => post<void>(`/references/${id}`, undefined, "DELETE"),
      onSuccess: done,
    }),
  };
}

/* ---------- audio ---------- */

const audioKey = (id: string) => ["audio", id] as const;

export const useVoices = () =>
  useQuery({ queryKey: ["voices"], queryFn: () => api<Page<Voice>>("/voices") });

export const useAudioPlan = (shortId: string) =>
  useQuery({
    queryKey: audioKey(shortId),
    queryFn: () => api<AudioPlan>(`/shorts/${shortId}/audio`),
  });

export function useAudioActions(shortId: string) {
  const qc = useQueryClient();
  const set = (p: AudioPlan) => {
    qc.setQueryData(audioKey(shortId), p);
    void qc.invalidateQueries({ queryKey: ["assets"] });
  };
  return {
    update: useMutation({
      mutationFn: (v: UpdateAudioInput) => post<AudioPlan>(`/shorts/${shortId}/audio`, v, "PUT"),
      onSuccess: set,
    }),
    generateAudio: useMutation({
      mutationFn: (v: { force?: boolean }) =>
        post<AudioPlan>(`/shorts/${shortId}/audio/generate`, v),
      onSuccess: set,
    }),
    addSfx: useMutation({
      mutationFn: (v: CreateSfxInput) => post<AudioPlan>(`/shorts/${shortId}/audio/sfx`, v),
      onSuccess: set,
    }),
    removeSfx: useMutation({
      mutationFn: (cueId: string) =>
        post<AudioPlan>(`/shorts/${shortId}/audio/sfx/${cueId}`, undefined, "DELETE"),
      onSuccess: set,
    }),
    generateSfx: useMutation({
      mutationFn: (cueId: string) =>
        post<AudioPlan>(`/shorts/${shortId}/audio/sfx/${cueId}/generate`),
      onSuccess: set,
    }),
  };
}

/* ---------- produce ---------- */

export const useProducePlan = (shortId: string) =>
  useQuery({
    queryKey: ["produce", shortId],
    queryFn: () => api<ProducePlan>(`/shorts/${shortId}/produce`),
  });

export function useSetEngine(shortId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { engine: VideoEngine; imageModel?: string }) =>
      post<ProducePlan>(`/shorts/${shortId}/produce`, v, "PUT"),
    onSuccess: (p) => qc.setQueryData(["produce", shortId], p),
  });
}
