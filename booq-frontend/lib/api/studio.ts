"use client";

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

export const useGenerateStoryboard = (shortId: string) =>
  useBoardAction<void>(shortId, () => post(`/shorts/${shortId}/storyboard/generate`));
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
export const useRegeneratePanel = (shortId: string) =>
  useBoardAction<string>(shortId, (panelId) =>
    post(`/shorts/${shortId}/storyboard/panels/${panelId}/regenerate`),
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
    mutationFn: (engine: VideoEngine) =>
      post<ProducePlan>(`/shorts/${shortId}/produce`, { engine }, "PUT"),
    onSuccess: (p) => qc.setQueryData(["produce", shortId], p),
  });
}
