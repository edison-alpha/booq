import { useState } from "react";
import { useShorts } from "@/lib/api/hooks";
import { useMembers } from "@/lib/api/resources";

/** Members list with search, plus the shorts waiting for approval and people without two-step sign-in. */
export function useTeamMembers() {
  const query = useMembers();
  const shorts = useShorts().data?.data ?? [];
  const [search, setSearch] = useState("");

  const all = query.data?.data ?? [];
  const term = search.toLowerCase();
  return {
    query,
    all,
    search,
    setSearch,
    members: all.filter((m) => !term || (m.name + m.email).toLowerCase().includes(term)),
    approvals: shorts.filter((s) => s.stage === "Ready to post"),
    withoutTwoFactor: all.filter((m) => m.twoFactor === "off"),
  };
}
