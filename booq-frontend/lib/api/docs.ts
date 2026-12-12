"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { DocKind, WorkspaceDoc } from "./types";

const KEY = ["workspace-docs"] as const;

export const useDocs = () =>
  useQuery({
    queryKey: KEY,
    queryFn: () => api<{ data: WorkspaceDoc[] }>("/workspace-docs"),
    retry: false,
  });

export function useDocActions() {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: KEY });
  return {
    add: useMutation({
      mutationFn: (v: { kind: DocKind; name: string; format: "md" | "pdf"; data: string }) =>
        api<{ data: WorkspaceDoc[] }>("/workspace-docs", {
          method: "POST",
          body: JSON.stringify(v),
        }),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api<void>(`/workspace-docs/${id}`, { method: "DELETE" }),
      onSuccess: done,
    }),
  };
}

/** A file as base64, which is how a PDF travels in the JSON body. */
export const fileToBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(new Error("The file could not be read."));
    r.readAsDataURL(file);
  });
