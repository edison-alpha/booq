"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

type Theme = "dark" | "light";
export type ModalKey =
  | "newshort"
  | "newjob"
  | "palette"
  | "ask"
  | "connectors"
  | "upload"
  | "connect"
  | "mcp"
  | "newworkspace"
  | "invite";

interface UiState {
  theme: Theme;
  collapsed: boolean;
  mobileNav: boolean;
  workspace: string;
  modal: ModalKey | null;
  modalArg: string | null;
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
      workspace: "Bia Studio",
      modal: null,
      modalArg: null,
      setTheme: (theme) => set({ theme }),
      toggleCollapsed: () => set((s) => ({ collapsed: !s.collapsed })),
      setMobileNav: (mobileNav) => set({ mobileNav }),
      setWorkspace: (workspace) => set({ workspace }),
      openModal: (modal, arg) => set({ modal, modalArg: arg ?? null }),
      closeModal: () => set({ modal: null, modalArg: null }),
    }),
    {
      name: "booq.ui",
      partialize: (s) => ({ theme: s.theme, collapsed: s.collapsed, workspace: s.workspace }),
      skipHydration: true,
    },
  ),
);
