import { useAccounts, useJobs, usePosts, useShorts } from "@/lib/api/hooks";
import { useMembers } from "@/lib/api/resources";
import { ACTIVE_STATUSES } from "@/lib/job-meta";
import { useConnectors } from "@/lib/stores/connectors-store";
import type { NavItem } from "@/modules/Shell/@types/type";

/** Badge numbers for the sidebar. `null` while the data is still loading. */
export function useNavCounts(): Record<NonNullable<NavItem["badge"]>, number | null> {
  const shorts = useShorts().data?.data;
  const jobs = useJobs().data?.data;
  const posts = usePosts().data?.data;
  const members = useMembers().data?.data;
  const connectors = useConnectors((c) => Object.keys(c.on).length);
  return {
    pipeline: shorts?.filter((s) => s.stage !== "Published").length ?? null,
    jobs: jobs?.filter((j) => ACTIVE_STATUSES.includes(j.status)).length ?? null,
    composer: shorts?.filter((s) => s.stage === "Ready to post").length ?? null,
    calendar: posts?.filter((p) => new Date(p.scheduledAt) > new Date()).length ?? null,
    connectors,
    team: members?.length ?? null,
  };
}

export function useAccountCount() {
  return useAccounts().data?.data.length ?? 0;
}
