"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { HermesSkill, HermesSkillHit } from "./types";

const KEY = ["hermes-skills"] as const;

export const useSkills = () =>
  useQuery({
    queryKey: KEY,
    queryFn: () => api<{ data: HermesSkill[] }>("/hermes/skills"),
    retry: false,
  });

/** Searches the skill registries. Runs only once a search is submitted. */
export const useSkillSearch = (q: string) =>
  useQuery({
    queryKey: ["hermes-skills-search", q],
    queryFn: () =>
      api<{ data: HermesSkillHit[] }>(`/hermes/skills/search?q=${encodeURIComponent(q)}`),
    enabled: q.trim().length >= 2,
    retry: false,
    staleTime: 5 * 60_000,
  });

export function useSkillActions() {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: KEY });
  return {
    install: useMutation({
      mutationFn: (identifier: string) =>
        api<{ data: HermesSkill[] }>("/hermes/skills", {
          method: "POST",
          body: JSON.stringify({ identifier }),
        }),
      onSuccess: done,
    }),
    addCustom: useMutation({
      mutationFn: (v: { name: string; content: string }) =>
        api<{ data: HermesSkill[] }>("/hermes/skills/custom", {
          method: "POST",
          body: JSON.stringify(v),
        }),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (name: string) =>
        api<void>(`/hermes/skills/${encodeURIComponent(name)}`, { method: "DELETE" }),
      onSuccess: done,
    }),
  };
}
