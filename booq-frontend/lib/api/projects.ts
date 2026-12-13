"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  Folder,
  MemberActivity,
  ProjectFile,
  Space,
  Project,
  ProjectDoc,
  StatusGroup,
  TaskStatusDef,
  Task,
  TaskAttachment,
  TaskComment,
  TaskDetail,
  TaskPriority,
  TaskPublication,
  TaskStatus,
} from "./types";

const PROJECTS = ["projects"] as const;
const TASKS = ["tasks"] as const;

const send = <T>(method: string, path: string, body?: unknown) =>
  api<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

const refreshTasks = (qc: QueryClient) => {
  void qc.invalidateQueries({ queryKey: TASKS });
  void qc.invalidateQueries({ queryKey: PROJECTS });
};

export const useProjects = () =>
  useQuery({ queryKey: PROJECTS, queryFn: () => api<{ data: Project[] }>("/projects") });

export function useProjectActions() {
  const qc = useQueryClient();
  const done = () => void qc.invalidateQueries({ queryKey: PROJECTS });
  return {
    create: useMutation({
      mutationFn: (v: {
        name: string;
        description?: string;
        color?: string;
        spaceId?: string | null;
        folderId?: string | null;
        icon?: string;
      }) => send<Project>("POST", "/projects", v),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: ({
        id,
        ...v
      }: {
        id: string;
        name?: string;
        description?: string;
        color?: string;
        status?: "active" | "archived";
        spaceId?: string | null;
        folderId?: string | null;
        icon?: string;
      }) => send<Project>("PATCH", `/projects/${id}`, v),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => send<void>("DELETE", `/projects/${id}`),
      onSuccess: () => {
        done();
        void qc.invalidateQueries({ queryKey: TASKS });
      },
    }),
  };
}

export type TaskFilter = { project?: string; status?: TaskStatus; mine?: boolean; q?: string };

export const useTasks = (f: TaskFilter = {}) => {
  const p = new URLSearchParams();
  if (f.project) p.set("project", f.project);
  if (f.status) p.set("status", f.status);
  if (f.mine) p.set("mine", "1");
  if (f.q?.trim()) p.set("q", f.q.trim());
  return useQuery({
    queryKey: [...TASKS, "list", p.toString()],
    queryFn: () => api<{ data: Task[] }>(`/tasks?${p}`),
  });
};

export const useTask = (id: string | null) =>
  useQuery({
    queryKey: [...TASKS, "one", id],
    queryFn: () => api<TaskDetail>(`/tasks/${id}`),
    enabled: Boolean(id),
  });

export type TaskInput = {
  projectId: string;
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string | null;
  assigneeIds?: string[];
  dueDate?: string | null;
  labels?: string[];
  topic?: string;
  publications?: TaskPublication[];
};

export function useTaskActions() {
  const qc = useQueryClient();
  return {
    create: useMutation({
      mutationFn: (v: TaskInput) => send<Task>("POST", "/tasks", v),
      onSuccess: () => refreshTasks(qc),
    }),
    update: useMutation({
      mutationFn: ({
        id,
        ...v
      }: { id: string } & Partial<Omit<TaskInput, "projectId">> & {
          projectId?: string;
          position?: number;
        }) => send<Task>("PATCH", `/tasks/${id}`, v),
      // The board moves the card at once and goes back if the server says no.
      onMutate: async ({ id, ...v }) => {
        await qc.cancelQueries({ queryKey: TASKS });
        const before = qc.getQueriesData<{ data: Task[] }>({ queryKey: [...TASKS, "list"] });
        for (const [key, data] of before)
          if (data)
            qc.setQueryData(key, {
              data: data.data.map((t) =>
                t.id === id
                  ? {
                      ...t,
                      ...(v.status ? { status: v.status } : {}),
                      ...(v.position !== undefined ? { position: v.position } : {}),
                    }
                  : t,
              ),
            });
        return { before };
      },
      onError: (_e, _v, ctx) => ctx?.before.forEach(([key, data]) => qc.setQueryData(key, data)),
      onSettled: () => refreshTasks(qc),
    }),
    remove: useMutation({
      mutationFn: (id: string) => send<void>("DELETE", `/tasks/${id}`),
      onSuccess: () => refreshTasks(qc),
    }),
    comment: useMutation({
      mutationFn: ({ id, body }: { id: string; body: string }) =>
        send<{ data: TaskComment[] }>("POST", `/tasks/${id}/comments`, { body }),
      onSuccess: () => refreshTasks(qc),
    }),
    attach: useMutation({
      mutationFn: ({ id, file }: { id: string; file: File }) => {
        const form = new FormData();
        form.set("file", file);
        return api<{ data: TaskAttachment[] }>(`/tasks/${id}/attachments`, {
          method: "POST",
          body: form,
        });
      },
      onSuccess: () => refreshTasks(qc),
    }),
    detach: useMutation({
      mutationFn: ({ id, assetId }: { id: string; assetId: string }) =>
        send<void>("DELETE", `/tasks/${id}/attachments/${assetId}`),
      onSuccess: () => refreshTasks(qc),
    }),
    review: useMutation({
      /** The server reviews in the background; this resolves when it is done, so the button can show progress. */
      mutationFn: async ({ id, assetId }: { id: string; assetId: string }) => {
        const path = `/tasks/${id}/attachments/${assetId}/review`;
        await send<{ state: string }>("POST", path, {});
        for (let i = 0; i < 200; i++) {
          await new Promise((r) => setTimeout(r, 3000));
          const s = await api<{ state: string; error?: string }>(path);
          if (s.state === "failed") throw new Error(s.error ?? "The review failed.");
          if (s.state !== "running") return;
        }
        throw new Error("The review is taking too long. Check the task again in a few minutes.");
      },
      onSuccess: () => refreshTasks(qc),
    }),
  };
}

/** A short-lived address that streams the stored file, so a player can use it. Fetched only when `on`. */
export const useAssetUrl = (assetId: string, on: boolean) =>
  useQuery({
    queryKey: ["asset-url", assetId],
    enabled: on,
    staleTime: 50 * 60_000,
    queryFn: () => api<{ url: string; name: string }>(`/assets/${assetId}/link?play=1`),
  });

export function useStatusActions() {
  const qc = useQueryClient();
  const done = () => {
    void qc.invalidateQueries({ queryKey: PROJECTS });
    void qc.invalidateQueries({ queryKey: TASKS });
  };
  return {
    create: useMutation({
      mutationFn: ({
        projectId,
        ...v
      }: {
        projectId: string;
        name: string;
        color: string;
        icon?: string;
        group: StatusGroup;
      }) => send<{ data: TaskStatusDef[] }>("POST", `/projects/${projectId}/statuses`, v),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: ({
        id,
        ...v
      }: {
        id: string;
        name?: string;
        color?: string;
        icon?: string;
        group?: StatusGroup;
        position?: number;
      }) => send<{ data: TaskStatusDef[] }>("PATCH", `/statuses/${id}`, v),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: ({ id, moveTo }: { id: string; moveTo?: string }) =>
        send<void>("DELETE", `/statuses/${id}${moveTo ? `?moveTo=${moveTo}` : ""}`),
      onSuccess: done,
    }),
  };
}

const DOCS = ["docs"] as const;

export const useProjectDocs = (projectId: string) =>
  useQuery({
    queryKey: [...DOCS, projectId],
    queryFn: () => api<{ data: ProjectDoc[] }>(`/projects/${projectId}/docs`),
  });

export function useDocActions(projectId?: string) {
  const qc = useQueryClient();
  const done = () => void qc.invalidateQueries({ queryKey: DOCS });
  return {
    create: useMutation({
      mutationFn: (v: { title: string; body?: string }) =>
        send<ProjectDoc>("POST", `/projects/${projectId}/docs`, v),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: ({ id, ...v }: { id: string; title?: string; body?: string }) =>
        send<ProjectDoc>("PATCH", `/docs/${id}`, v),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => send<void>("DELETE", `/docs/${id}`),
      onSuccess: done,
    }),
  };
}

const SPACES = ["spaces"] as const;

export const useSpaces = () =>
  useQuery({
    queryKey: SPACES,
    queryFn: () => api<{ spaces: Space[]; folders: Folder[] }>("/spaces"),
  });

export function useSpaceActions() {
  const qc = useQueryClient();
  const done = () => {
    void qc.invalidateQueries({ queryKey: SPACES });
    void qc.invalidateQueries({ queryKey: PROJECTS });
    void qc.invalidateQueries({ queryKey: DOCS });
  };
  return {
    createSpace: useMutation({
      mutationFn: (v: { name: string; color: string; icon?: string }) =>
        send<Space>("POST", "/spaces", v),
      onSuccess: done,
    }),
    updateSpace: useMutation({
      mutationFn: ({ id, ...v }: { id: string; name?: string; color?: string; icon?: string }) =>
        send<Space>("PATCH", `/spaces/${id}`, v),
      onSuccess: done,
    }),
    removeSpace: useMutation({
      mutationFn: (id: string) => send<void>("DELETE", `/spaces/${id}`),
      onSuccess: done,
    }),
    createFolder: useMutation({
      mutationFn: (v: { spaceId: string; name: string }) => send<Folder>("POST", "/folders", v),
      onSuccess: done,
    }),
    renameFolder: useMutation({
      mutationFn: ({ id, name }: { id: string; name: string }) =>
        send<Folder>("PATCH", `/folders/${id}`, { name }),
      onSuccess: done,
    }),
    removeFolder: useMutation({
      mutationFn: (id: string) => send<void>("DELETE", `/folders/${id}`),
      onSuccess: done,
    }),
    createDoc: useMutation({
      mutationFn: (v: { title: string; spaceId?: string | null; folderId?: string | null }) =>
        send<ProjectDoc>("POST", "/docs", { spaceId: null, ...v }),
      onSuccess: done,
    }),
  };
}

/** Every doc of the workspace without its text, for the sidebar. */
export const useWorkspaceDocs = () =>
  useQuery({
    queryKey: [...DOCS, "all"],
    queryFn: () => api<{ data: ProjectDoc[] }>("/docs"),
  });

export const useDoc = (id: string) =>
  useQuery({ queryKey: [...DOCS, "one", id], queryFn: () => api<ProjectDoc>(`/docs/${id}`) });

export const useProjectFiles = (projectId: string) =>
  useQuery({
    queryKey: ["project-files", projectId],
    queryFn: () => api<{ data: ProjectFile[] }>(`/projects/${projectId}/files`),
  });

/** A person's real work: counts, open tasks and latest comments. */
export const useMemberActivity = (memberId: string) =>
  useQuery({
    queryKey: [...TASKS, "member", memberId],
    queryFn: () => api<MemberActivity>(`/members/${memberId}/activity`),
  });
