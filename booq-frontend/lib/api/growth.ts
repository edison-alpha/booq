"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { Growth, GrowthRange } from "./types";

/** How long the server may hold a question that has nothing new to answer. */
const HOLD_SECONDS = 20;

/**
 * Growth worked out from the readings an AI sent through MCP. It asks with the version it already has and the
 * server holds the question until something new arrives, so a reading shows up within a couple of seconds
 * while an idle page makes only a few requests a minute.
 */
export const useGrowth = (range: GrowthRange) => {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ["growth", range],
    queryFn: async (): Promise<Growth> => {
      const have = qc.getQueryData<Growth>(["growth", range]);
      const r = await api<Growth | { unchanged: true; version: string }>(
        `/growth?range=${range}${have ? `&since=${encodeURIComponent(have.version)}&wait=${HOLD_SECONDS}` : ""}`,
      );
      if ("unchanged" in r && have) return have;
      return r as Growth;
    },
    // A question already waiting at the server absorbs these ticks; a new one starts right after it is answered.
    refetchInterval: 1000,
    // No polling while the tab is hidden: nobody is looking, and it comes back on focus.
    refetchIntervalInBackground: false,
  });
};

export const useRemoveAccountReadings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ platform, handle }: { platform: string; handle: string }) =>
      api(
        `/growth/accounts?platform=${encodeURIComponent(platform)}&handle=${encodeURIComponent(handle)}`,
        {
          method: "DELETE",
          headers: { "idempotency-key": crypto.randomUUID() },
        },
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["growth"] }),
  });
};
