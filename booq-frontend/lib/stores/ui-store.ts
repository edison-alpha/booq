"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

type Theme = "dark" | "light";
export type ModalKey =
  "newshort" | "newjob" | "palette" | "ask" | "upload" | "connect" | "newworkspace" | "invite";

interface UiState {
  theme: Theme;
  collapsed: boolean;
  mobileNav: boolean;
  workspace: string;
  /** Resolved from the real workspace list; sent to the API as x-workspace. */
  workspaceId: string | null;
  setWorkspaceId: (id: string | null) => void;
  modal: ModalKey | null;
  modalArg: string | null;
  /** The model chosen for writing tasks, as `provider:id`. Null means the first one available. */
  aiModel: string | null;
  setAiModel: (k: string | null) => void;
  setTheme: (t: Theme) => void;
  toggleCollapsed: () => void;
  setMobileNav: (open: boolean) => void;
  setWorkspace: (name: string) => void;
  openModal: (k: ModalKey, arg?: string) => void;
  closeModal: () => void;
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      theme: "dark",
      collapsed: false,
      mobileNav: false,
      workspace: "",
      workspaceId: null,
      setWorkspaceId: (workspaceId) => set({ workspaceId }),
      modal: null,
      modalArg: null,
      aiModel: null,
      setAiModel: (aiModel) => set({ aiModel }),
      setTheme: (theme) => set({ theme }),
      toggleCollapsed: () => set((s) => ({ collapsed: !s.collapsed })),
      setMobileNav: (mobileNav) => set({ mobileNav }),
      setWorkspace: (workspace) => set({ workspace }),
      openModal: (modal, arg) => set({ modal, modalArg: arg ?? null }),
      closeModal: () => set({ modal: null, modalArg: null }),
    }),
    {
      name: "booq.ui",
      partialize: (s) => ({
        theme: s.theme,
        collapsed: s.collapsed,
        workspace: s.workspace,
        aiModel: s.aiModel,
      }),
      skipHydration: true,
    },
  ),
);
