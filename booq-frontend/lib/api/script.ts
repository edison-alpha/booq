"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { ScriptBeat } from "./types";

export type ScriptVersion = { version: number; beats: ScriptBeat[]; author: string; at: string };

const post = <T>(path: string, body: unknown, method = "POST") =>
  api<T>(path, {
    method,
    headers: { "idempotency-key": crypto.randomUUID() },
    body: JSON.stringify(body),
  });

const key = (shortId: string) => ["script", shortId] as const;

export const useScriptVersions = (shortId: string) =>
  useQuery({
    queryKey: key(shortId),
    queryFn: () => api<{ data: ScriptVersion[] }>(`/shorts/${shortId}/script`),
  });

/** Every script change makes a new version, so the short and the version list both refresh. */
function useRefresh(shortId: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: key(shortId) });
    void qc.invalidateQueries({ queryKey: ["shorts"] });
    void qc.invalidateQueries({ queryKey: ["storyboard", shortId] });
  };
}

export function useScriptActions(shortId: string) {
  const onSuccess = useRefresh(shortId);
  return {
    save: useMutation({
      mutationFn: (beats: { kind: ScriptBeat["kind"]; text: string }[]) =>
        post<ScriptVersion>(`/shorts/${shortId}/script`, { beats }, "PUT"),
      onSuccess,
    }),
    generate: useMutation({
      mutationFn: (v: {
        topic?: string;
        tone?: string;
        lengthSec?: number;
        notes?: string;
        ai?: string;
      }) => post<ScriptVersion>(`/shorts/${shortId}/script/generate`, v),
      onSuccess,
    }),
    rewrite: useMutation({
      mutationFn: (v: { index: number; instruction: string; ai?: string }) =>
        post<ScriptVersion>(`/shorts/${shortId}/script/rewrite`, v),
      onSuccess,
    }),
  };
}
