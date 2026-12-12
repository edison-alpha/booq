"use client";

import { useAccounts } from "@/lib/api/hooks";
import { useIntegrations } from "@/lib/api/resources";
import { PLATFORMS, type Integration } from "@/lib/api/types";
import type { Item } from "@/modules/Integrations/@types/type";

export function useItems(): { items: Item[]; pending: boolean; error: Error | null } {
  const ints = useIntegrations();
  const accs = useAccounts();
  const social: Item[] = PLATFORMS.map((p) => {
    const a = accs.data?.data.find((x) => x.platform === p);
    return {
      id: p,
      name: p,
      group: "Social accounts",
      description: a ? a.handle : "Not connected",
      on: !!a && a.status !== "Expired",
      social: true,
      accountId: a?.id,
    };
  });
  const rest: Item[] = (ints.data?.data ?? []).map((i: Integration) => ({
    id: i.id,
    name: i.name,
    group: i.group,
    description: i.description,
    on: i.enabled,
    note: i.note,
    connect: i.connect,
  }));
  return {
    items: [...social, ...rest],
    pending: ints.isPending || accs.isPending,
    error: (ints.error ?? accs.error) as Error | null,
  };
}
