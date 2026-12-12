"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { MotionConfig } from "motion/react";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { api, ApiError } from "@/lib/api/client";
import type { Workspace } from "@/lib/api/types";
import { useUi } from "@/lib/stores/ui-store";

/** Keeps the chosen workspace real: its id goes out with every request, and a missing or removed one falls back to the first the person belongs to. */
function WorkspaceSync() {
  const path = usePathname();
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ["workspaces"],
    queryFn: () => api<{ data: Workspace[] }>("/workspaces"),
    enabled: path !== "/signin" && !path.startsWith("/auth"),
    retry: false,
  }).data?.data;
  const name = useUi((s) => s.workspace);
  const id = useUi((s) => s.workspaceId);
  useEffect(() => {
    if (!list?.length) return;
    const w = list.find((x) => x.name === name) ?? list[0]!;
    if (w.name !== name) useUi.getState().setWorkspace(w.name);
    if (w.id !== id) {
      useUi.getState().setWorkspaceId(w.id);
      if (id) void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "workspaces" });
    }
  }, [list, name, id, qc]);
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: true,
            retry: (count, err) =>
              !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
          },
        },
      }),
  );
  const theme = useUi((s) => s.theme);
  const collapsed = useUi((s) => s.collapsed);

  useEffect(() => {
    void useUi.persist.rehydrate();
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.collapsed = String(collapsed);
  }, [theme, collapsed]);

  return (
    <NuqsAdapter>
      <QueryClientProvider client={client}>
        <MotionConfig reducedMotion="user">
          <WorkspaceSync />
          {children}
        </MotionConfig>
        <Toaster
          theme={theme}
          position="bottom-center"
          gap={8}
          toastOptions={{
            unstyled: false,
            className:
              "!rounded-full !border-0 !bg-[#1f1f1f] !px-4 !py-2.5 !text-[13px] !font-medium !text-[#f5f5f5] !shadow-[0_14px_40px_rgba(0,0,0,.55),0_0_0_1px_#2e2e2e]",
            classNames: {
              icon: "!mr-0.5",
              actionButton: "!rounded-full !bg-transparent !px-3 !text-[#8fb2ff] !font-semibold",
              cancelButton: "!rounded-full",
            },
          }}
        />
        {process.env.NODE_ENV === "development" && (
          <ReactQueryDevtools buttonPosition="bottom-left" />
        )}
      </QueryClientProvider>
    </NuqsAdapter>
  );
}
