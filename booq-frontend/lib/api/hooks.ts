"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  Account,
  AgentState,
  Analytics,
  Platform,
  Range,
  CreatePostsInput,
  CreateRevisionInput,
  CreateShortInput,
  AgentModels,
  Job,
  JobDetail,
  Me,
  Page,
  Post,
  Short,
  ShortDetail,
  Stage,
  UpdatePostInput,
} from "./types";

export const qk = {
  me: ["me"] as const,
  shorts: ["shorts"] as const,
  jobs: ["jobs"] as const,
};

const idem = () => ({ "idempotency-key": crypto.randomUUID() });

export const useMe = () =>
  useQuery({ queryKey: qk.me, queryFn: () => api<Me>("/me"), retry: false, staleTime: 60_000 });

export const useShorts = () =>
  useQuery({ queryKey: qk.shorts, queryFn: () => api<Page<Short>>("/shorts?limit=200") });

export function useCreateShort() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateShortInput) =>
      api<Short>("/shorts", { method: "POST", headers: idem(), body: JSON.stringify(input) }),
    onSuccess: (short) =>
      qc.setQueryData<Page<Short>>(qk.shorts, (p) => (p ? { ...p, data: [short, ...p.data] } : p)),
  });
}

export function useDeleteShort() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/shorts/${id}`, { method: "DELETE" }),
    onSuccess: (_d, id) =>
      qc.setQueryData<Page<Short>>(qk.shorts, (p) =>
        p ? { ...p, data: p.data.filter((s) => s.id !== id) } : p,
      ),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.shorts }),
  });
}

/** Moves a card right away and rolls back if the server rejects the transition. */
export function useMoveShort() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: Stage }) =>
      api<Short>(`/shorts/${id}`, { method: "PATCH", body: JSON.stringify({ stage }) }),
    onMutate: async ({ id, stage }) => {
      await qc.cancelQueries({ queryKey: qk.shorts });
      const prev = qc.getQueryData<Page<Short>>(qk.shorts);
      qc.setQueryData<Page<Short>>(qk.shorts, (p) =>
        p ? { ...p, data: p.data.map((s) => (s.id === id ? { ...s, stage } : s)) } : p,
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(qk.shorts, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.shorts }),
  });
}

export const useJobs = () =>
  useQuery({ queryKey: qk.jobs, queryFn: () => api<Page<Job>>("/jobs?limit=100") });

export function useJobAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "retry" | "cancel" }) =>
      api<Job>(`/jobs/${id}:${action}`, { method: "POST", headers: idem() }),
    onSuccess: (job) => {
      qc.setQueryData<Page<Job>>(qk.jobs, (p) =>
        p ? { ...p, data: p.data.map((j) => (j.id === job.id ? job : j)) } : p,
      );
      void qc.invalidateQueries({ queryKey: [...qk.jobs, job.id] });
    },
  });
}

export const useShort = (id: string) =>
  useQuery({ queryKey: [...qk.shorts, id], queryFn: () => api<ShortDetail>(`/shorts/${id}`) });

export const useJob = (id: string) =>
  useQuery({
    queryKey: [...qk.jobs, id],
    queryFn: () => api<JobDetail>(`/jobs/${id}`),
    refetchInterval: (q) =>
      q.state.data && ["running", "queued"].includes(q.state.data.status) ? 4000 : false,
  });

export function useCreateRevision(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRevisionInput) =>
      api<JobDetail>(`/jobs/${jobId}/revisions`, {
        method: "POST",
        headers: idem(),
        body: JSON.stringify(input),
      }),
    onSuccess: (job) => {
      qc.setQueryData([...qk.jobs, jobId], job);
      void qc.invalidateQueries({ queryKey: qk.jobs });
    },
  });
}

export const qkPosts = ["posts"] as const;
export const qkAccounts = ["accounts"] as const;

export const usePosts = () =>
  useQuery({ queryKey: qkPosts, queryFn: () => api<Page<Post>>("/posts") });
export const useAccounts = () =>
  useQuery({ queryKey: qkAccounts, queryFn: () => api<Page<Account>>("/accounts") });

export function useUpdatePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdatePostInput & { id: string }) =>
      api<Post>(`/posts/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
    onMutate: async ({ id, ...patch }) => {
      await qc.cancelQueries({ queryKey: qkPosts });
      const prev = qc.getQueryData<Page<Post>>(qkPosts);
      qc.setQueryData<Page<Post>>(qkPosts, (p) =>
        p ? { ...p, data: p.data.map((x) => (x.id === id ? { ...x, ...patch } : x)) } : p,
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(qkPosts, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: qkPosts }),
  });
}

export function usePostAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      action,
    }: {
      id: string;
      action: "approve" | "retry" | "delete";
    }): Promise<void> => {
      if (action === "delete") await api<void>(`/posts/${id}`, { method: "DELETE" });
      else await api<Post>(`/posts/${id}/${action}`, { method: "POST", headers: idem() });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qkPosts }),
  });
}

export function useCreatePosts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePostsInput) =>
      api<Page<Post>>("/posts", { method: "POST", headers: idem(), body: JSON.stringify(input) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkPosts });
      void qc.invalidateQueries({ queryKey: qk.shorts });
    },
  });
}

export function useReconnectAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<Account>(`/accounts/${id}/reconnect`, { method: "POST", headers: idem() }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qkAccounts }),
  });
}

export const useSuggestCaption = () =>
  useMutation({
    mutationFn: (input: { title: string; platform: string; series?: string | null; ai?: string }) =>
      api<{ caption: string }>("/ai/caption", { method: "POST", body: JSON.stringify(input) }),
  });

export const useAccount = (id: string) =>
  useQuery({ queryKey: [...qkAccounts, id], queryFn: () => api<Account>(`/accounts/${id}`) });

export function useConnectAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { platform: Platform; handle: string }) =>
      api<Account>("/accounts", { method: "POST", headers: idem(), body: JSON.stringify(input) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qkAccounts }),
  });
}

export function useDisconnectAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/accounts/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qkAccounts }),
  });
}

export const useAnalytics = (range: Range) =>
  useQuery({
    queryKey: ["analytics", range],
    queryFn: () => api<Analytics>(`/analytics?range=${range}`),
    placeholderData: (p) => p,
  });

const qkAgent = ["agent"] as const;
export const useAgentModels = () =>
  useQuery({
    queryKey: ["agent-models"],
    queryFn: () => api<AgentModels>("/agent/models"),
    staleTime: 60_000,
  });
export const useAgent = () =>
  useQuery({ queryKey: qkAgent, queryFn: () => api<AgentState>("/agent") });

export function useAgentMutations() {
  const qc = useQueryClient();
  const set = (s: AgentState) => qc.setQueryData(qkAgent, s);
  return {
    send: useMutation({
      mutationFn: (v: {
        text: string;
        provider?: "claude" | "hermes";
        model?: string;
        images?: { mime: string; data: string }[];
      }) => api<AgentState>("/agent/messages", { method: "POST", body: JSON.stringify(v) }),
      onSuccess: (s) => {
        set(s);
        // The agent may have created or changed tasks.
        void qc.invalidateQueries({ queryKey: ["tasks"] });
        void qc.invalidateQueries({ queryKey: ["projects"] });
      },
    }),
    addIdeas: useMutation({
      mutationFn: (v: { messageId: string; index: number | "all" }) =>
        api<AgentState>("/agent/ideas", { method: "POST", body: JSON.stringify(v) }),
      onSuccess: (s) => {
        set(s);
        void qc.invalidateQueries({ queryKey: qk.shorts });
      },
    }),
    decide: useMutation({
      mutationFn: (v: { id: string; decision: "approve" | "dismiss" }) =>
        api<AgentState>(`/agent/tasks/${v.id}`, {
          method: "POST",
          body: JSON.stringify({ decision: v.decision }),
        }),
      onSuccess: set,
    }),
    clear: useMutation({
      mutationFn: () => api<AgentState>("/agent", { method: "DELETE" }),
      onSuccess: set,
    }),
  };
}

export function useCreateJobSimple() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { type: string; shortId: string; engine?: string }) =>
      api<Job>("/jobs", { method: "POST", headers: idem(), body: JSON.stringify(input) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.jobs }),
  });
}
