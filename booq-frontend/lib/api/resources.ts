"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  ApiKey,
  Asset,
  Channel,
  ChannelReport,
  InboxMessage,
  Integration,
  Member,
  Notification,
  Page,
  Platform,
  Prefs,
  Role,
  Workspace,
  AssetKind,
} from "./types";

const list =
  <T>(key: string, path: string) =>
  () =>
    useQuery({ queryKey: [key], queryFn: () => api<Page<T>>(path) });
const one =
  <T>(key: string, base: string) =>
  (id: string) =>
    useQuery({ queryKey: [key, id], queryFn: () => api<T>(`${base}/${id}`) });

const send = <T>(method: string, path: string, body?: unknown) =>
  api<T>(path, {
    method,
    headers: { "idempotency-key": crypto.randomUUID() },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

/** Runs a mutation and refetches every listed query key afterwards. */
function useAction<I, O>(fn: (input: I) => Promise<O>, keys: string[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const k of keys) void qc.invalidateQueries({ queryKey: [k] });
    },
  });
}

export const useInbox = list<InboxMessage>("inbox", "/inbox");
export const useReplyInbox = () =>
  useAction(
    ({ id, text }: { id: string; text: string }) =>
      send<InboxMessage>("POST", `/inbox/${id}/reply`, { text }),
    ["inbox"],
  );
export const useInboxState = () =>
  useAction(
    ({ id, ...patch }: { id: string } & Partial<Pick<InboxMessage, "unread" | "done">>) =>
      send<InboxMessage>("POST", `/inbox/${id}/state`, patch),
    ["inbox"],
  );

export const useChannels = list<Channel>("channels", "/channels");
export const useChannel = one<ChannelReport>("channels", "/channels");
export const useAddChannel = () =>
  useAction(
    (v: { handle: string; platform: Platform }) => send<Channel>("POST", "/channels", v),
    ["channels"],
  );
export const useRefreshChannel = () =>
  useAction((id: string) => send<Channel>("POST", `/channels/${id}/refresh`), ["channels"]);
export const useDeleteChannel = () =>
  useAction((id: string) => send<void>("DELETE", `/channels/${id}`), ["channels"]);

export const useAssets = list<Asset>("assets", "/assets");
export const useAsset = one<Asset>("assets", "/assets");
export const useUploadAsset = () =>
  useAction(
    (v: { name: string; kind: AssetKind; size: string; folder: string }) =>
      send<Asset>("POST", "/assets", v),
    ["assets"],
  );
export const useUpdateAsset = () =>
  useAction(
    ({ id, ...patch }: { id: string } & Partial<Asset>) =>
      send<Asset>("PATCH", `/assets/${id}`, patch),
    ["assets"],
  );
export const useDeleteAsset = () =>
  useAction((id: string) => send<void>("DELETE", `/assets/${id}`), ["assets"]);

export const useIntegrations = list<Integration>("integrations", "/integrations");
export const useIntegration = one<Integration>("integrations", "/integrations");
export const useUpdateIntegration = () =>
  useAction(
    ({ id, ...patch }: { id: string } & Partial<Integration>) =>
      send<Integration>("PATCH", `/integrations/${id}`, patch),
    ["integrations"],
  );

export const useMembers = list<Member>("members", "/members");
export const useMember = one<Member>("members", "/members");
export const useInvite = () =>
  useAction((v: { email: string; role: Role }) => send<Member>("POST", "/members", v), ["members"]);
export const useUpdateMember = () =>
  useAction(
    ({ id, ...patch }: { id: string } & Partial<Member>) =>
      send<Member>("PATCH", `/members/${id}`, patch),
    ["members"],
  );
export const useRemoveMember = () =>
  useAction((id: string) => send<void>("DELETE", `/members/${id}`), ["members"]);

export const useWorkspaces = list<Workspace>("workspaces", "/workspaces");
export const useWorkspace = one<Workspace>("workspaces", "/workspaces");
export const useCreateWorkspace = () =>
  useAction((name: string) => send<Workspace>("POST", "/workspaces", { name }), ["workspaces"]);
export const useUpdateWorkspace = () =>
  useAction(
    ({ id, ...patch }: { id: string } & Partial<Workspace>) =>
      send<Workspace>("PATCH", `/workspaces/${id}`, patch),
    ["workspaces"],
  );
export const useDeleteWorkspace = () =>
  useAction((id: string) => send<void>("DELETE", `/workspaces/${id}`), ["workspaces"]);

export const usePrefs = () =>
  useQuery({ queryKey: ["prefs"], queryFn: () => api<Prefs>("/prefs") });
export const useUpdatePrefs = () =>
  useAction(
    (patch: Partial<Prefs>) => send<Prefs>("PATCH", "/prefs", patch),
    ["prefs", "integrations"],
  );

export const useApiKeys = list<ApiKey>("apiKeys", "/api-keys");
export const useCreateKey = () =>
  useAction(
    (name: string) => send<ApiKey & { secret: string }>("POST", "/api-keys", { name }),
    ["apiKeys"],
  );
export const useDeleteKey = () =>
  useAction((id: string) => send<void>("DELETE", `/api-keys/${id}`), ["apiKeys"]);

export const useNotifications = list<Notification>("notifications", "/notifications");
export const useMarkRead = () =>
  useAction(() => send<Page<Notification>>("POST", "/notifications/read"), ["notifications"]);
