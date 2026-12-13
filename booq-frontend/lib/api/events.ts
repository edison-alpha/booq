"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { CalendarEvent } from "./types";

const send = <T>(method: string, path: string, body?: unknown) =>
  api<T>(path, {
    method,
    headers: { "idempotency-key": crypto.randomUUID() },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export type EventInput = {
  title: string;
  detail: string;
  /** ISO instants, so the time means the same thing wherever it is read. */
  startsAt: string;
  endsAt: string;
  remindMin: number | null;
};

/** Events scheduled in booq between two instants. */
export const useEvents = (from: Date, to: Date) =>
  useQuery({
    queryKey: ["events", from.toISOString(), to.toISOString()],
    queryFn: () =>
      api<{ data: CalendarEvent[] }>(
        `/events?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`,
      ),
  });

export function useEventActions() {
  const qc = useQueryClient();
  const refresh = () => {
    for (const k of ["events", "notifications", "google-events"])
      void qc.invalidateQueries({ queryKey: [k] });
  };
  return {
    create: useMutation({
      mutationFn: (v: EventInput) => send<CalendarEvent>("POST", "/events", v),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, ...v }: { id: string } & Partial<EventInput>) =>
        send<CalendarEvent>("PATCH", `/events/${id}`, v),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => send("DELETE", `/events/${id}`),
      onSuccess: refresh,
    }),
  };
}
