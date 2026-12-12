"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { CONNECTORS, CONNECTORS_DEFAULT_ON, type Connector } from "@/lib/connectors-catalog";

interface ConnectorsState {
  on: Record<string, true>;
  custom: Connector[];
  toggle: (id: string) => boolean;
  addCustom: (name: string, url?: string) => void;
}

/** Shared by the sidebar badge and the modal. Mock only: it persists in this browser. */
export const useConnectors = create<ConnectorsState>()(
  persist(
    (set, get) => ({
      on: Object.fromEntries(CONNECTORS_DEFAULT_ON.map((id) => [id, true as const])),
      custom: [],
      toggle: (id) => {
        const next = { ...get().on };
        const nowOn = !next[id];
        if (nowOn) next[id] = true;
        else delete next[id];
        set({ on: next });
        return nowOn;
      },
      addCustom: (name, url) => {
        const id = `cust-${Date.now().toString(36)}`;
        const description = url
          ? `Your server · ${url.replace(/^https?:\/\//, "").slice(0, 40)}`
          : "Your own tools";
        set((s) => ({
          custom: [...s.custom, { id, name, description, cat: "Developer", custom: true }],
          on: { ...s.on, [id]: true },
        }));
      },
    }),
    { name: "booq.connectors", skipHydration: true },
  ),
);

export const allConnectors = (custom: Connector[]) => [...CONNECTORS, ...custom];
