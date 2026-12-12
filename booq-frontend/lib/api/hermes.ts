"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { HermesLogin, HermesStatus, Integration } from "./types";

const send = <T>(method: string, path: string, body?: unknown) =>
  api<T>(path, {
    method,
    headers: { "idempotency-key": crypto.randomUUID() },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const KEY = ["hermes"] as const;

export const useHermesStatus = () =>
  useQuery({ queryKey: KEY, queryFn: () => api<HermesStatus>("/hermes/status"), retry: false });

/** Refreshes the Hermes status and the integrations list, which shows the same accounts. */
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: KEY });
    void qc.invalidateQueries({ queryKey: ["integrations"] });
  };
}

export function useHermesActions() {
  const refresh = useRefresh();
  const opts = { onSuccess: refresh };
  return {
    startLogin: useMutation({
      mutationFn: (v: { provider: string; label?: string }) =>
        send<HermesLogin>("POST", "/hermes/login", v),
    }),
    sendCode: useMutation({
      mutationFn: (v: { id: string; code: string }) =>
        send<HermesLogin>("POST", `/hermes/login/${v.id}/code`, { code: v.code }),
    }),
    cancelLogin: useMutation({
      mutationFn: (id: string) => send<void>("DELETE", `/hermes/login/${id}`),
    }),
    addAccount: useMutation({
      mutationFn: (v: { provider: string; label: string; apiKey: string }) =>
        send<HermesStatus>("POST", "/hermes/accounts", v),
      ...opts,
    }),
    removeAccount: useMutation({
      mutationFn: (v: { provider: string; index: number }) =>
        send<HermesStatus>("DELETE", `/hermes/accounts/${v.provider}/${v.index}`),
      ...opts,
    }),
    use: useMutation({
      mutationFn: (v: { provider: string; model?: string }) =>
        send<HermesStatus>("POST", "/hermes/use", v),
      ...opts,
    }),
    endpoint: useMutation({
      mutationFn: (v: { baseUrl: string; apiKey?: string; model: string }) =>
        send<HermesStatus>("POST", "/hermes/endpoint", v),
      ...opts,
    }),
    refresh,
  };
}

/** Polls one browser sign-in until it finishes. */
export const useHermesLogin = (id: string | null) =>
  useQuery({
    queryKey: ["hermes-login", id],
    queryFn: () => api<HermesLogin>(`/hermes/login/${id}`),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data && q.state.data.status !== "pending" ? false : 2000),
    retry: false,
  });

export function useSaveCredentials() {
  const qc = useQueryClient();
  const done = () => void qc.invalidateQueries({ queryKey: ["integrations"] });
  return {
    save: useMutation({
      mutationFn: (v: { id: string; apiKey?: string; url?: string }) =>
        send<Integration>("PUT", `/integrations/${v.id}/credentials`, {
          apiKey: v.apiKey,
          url: v.url,
        }),
      onSuccess: done,
    }),
    clear: useMutation({
      mutationFn: (id: string) => send<void>("DELETE", `/integrations/${id}/credentials`),
      onSuccess: done,
    }),
  };
}
