"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

const send = <T>(method: string, path: string, body?: unknown) =>
  api<T>(path, {
    method,
    headers: { "idempotency-key": crypto.randomUUID() },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

/** Opens Google's consent screen for a YouTube channel or the calendar, then returns here. */
export const useConnectGoogle = () =>
  useMutation({
    mutationFn: async (kind: "youtube" | "calendar") => {
      const { url } = await send<{ url: string }>("POST", "/connect/google", {
        kind,
        app: window.location.origin,
      });
      window.location.assign(url);
    },
  });

function useRefreshing() {
  const qc = useQueryClient();
  return () => {
    for (const k of ["integrations", "accounts", "posts"])
      void qc.invalidateQueries({ queryKey: [k] });
  };
}

export const useCalendarSync = () =>
  useMutation({
    mutationFn: () =>
      send<{ created: number; updated: number; removed: number }>("POST", "/calendar/sync"),
    onSuccess: useRefreshing(),
  });

/** Pulls the accounts linked in the publishing hub into booq. */
export const useSocialSync = () =>
  useMutation({
    mutationFn: () => send<{ accounts: number }>("POST", "/social/sync"),
    onSuccess: useRefreshing(),
  });

export const useAttachVideo = (shortId: string) => {
  const qc = useQueryClient();
  return {
    attach: useMutation({
      mutationFn: (assetId: string) => send("PUT", `/shorts/${shortId}/video`, { assetId }),
      onSuccess: () => void qc.invalidateQueries({ queryKey: ["short-video", shortId] }),
    }),
    detach: useMutation({
      mutationFn: () => send("DELETE", `/shorts/${shortId}/video`),
      onSuccess: () => void qc.invalidateQueries({ queryKey: ["short-video", shortId] }),
    }),
  };
};

export type ShortVideo = { assetId: string | null; name: string | null; url: string | null };
export const useShortVideo = (shortId: string) =>
  useQuery({
    queryKey: ["short-video", shortId],
    queryFn: () => api<ShortVideo>(`/shorts/${shortId}/video`),
    staleTime: 30 * 60_000,
  });

/** A short-lived link to one stored file, for a player. */
export const useAssetLink = (assetId: string | null | undefined) =>
  useQuery({
    queryKey: ["asset-link", assetId],
    queryFn: () => api<{ name: string; url: string }>(`/assets/${assetId}/link`),
    enabled: Boolean(assetId),
    staleTime: 4 * 60_000,
  });

/**
 * Asks the server for a short-lived download link, then lets the browser fetch the file from it. The server
 * answers with "attachment", so the browser saves the file itself: nothing is read into the page's memory.
 */
export async function downloadAssets(ids: string[]) {
  for (const [i, id] of ids.entries()) {
    const { url } = await api<{ url: string; name: string }>(`/assets/${id}/link?download=1`);
    const a = document.createElement("a");
    a.href = url;
    a.rel = "noopener";
    a.hidden = true;
    document.body.append(a);
    a.click();
    a.remove();
    // Browsers drop a burst of downloads, so several files go one after another.
    if (i < ids.length - 1) await new Promise((r) => setTimeout(r, 400));
  }
}

export type GoogleEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  link: string | null;
};

/** What is already in the connected Google Calendar between two days. Empty and disconnected is not an error. */
export const useGoogleEvents = (from: Date, to: Date) =>
  useQuery({
    queryKey: ["google-events", from.toISOString(), to.toISOString()],
    queryFn: () =>
      api<{ connected: boolean; calendar: string | null; events: GoogleEvent[] }>(
        `/calendar/google?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`,
      ),
    staleTime: 60_000,
    retry: false,
  });
