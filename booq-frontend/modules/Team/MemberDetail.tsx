"use client";

import { useJobs, useShorts } from "@/lib/api/hooks";
import { useMember } from "@/lib/api/resources";
import { Kpi } from "@/components/card/kpi-card";
import { BackLink } from "@/components/layout/back-link";
import { Skeleton } from "@/components/loading/skeleton";
import { NotFound } from "@/components/not-found/not-found";
import { MemberAccessCard } from "@/modules/Team/components/member-access-card";
import { MemberHeader } from "@/modules/Team/components/member-header";
import { MemberShortsCard } from "@/modules/Team/components/member-shorts-card";
import { approvedThisMonth, commentCount } from "@/modules/Team/utils/helpers";

export function MemberDetail({ id }: { id: string }) {
  const query = useMember(id);
  const shorts = useShorts().data?.data ?? [];
  const jobs = useJobs().data?.data ?? [];

  if (query.isPending) return <Skeleton className="h-96" />;
  if (query.isError)
    return (
      <NotFound
        what="Person"
        backHref="/team"
        backLabel="Team"
      />
    );

  const m = query.data;
  const owned = shorts.filter((s) => s.owners.includes(m.id));
  const ownedJobs = jobs.filter((j) => owned.some((s) => s.id === j.shortId));

  return (
    <>
      <BackLink href="/team">Team</BackLink>
      <MemberHeader m={m} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon="film"
          label="Shorts owned"
          value={String(owned.length)}
        />
        <Kpi
          icon="jobs"
          label="Jobs"
          value={String(ownedJobs.length)}
        />
        <Kpi
          icon="check"
          label="Approved this month"
          value={String(approvedThisMonth(m.id))}
        />
        <Kpi
          icon="message"
          label="Comments"
          value={String(commentCount(m.id))}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <MemberShortsCard shorts={owned} />
        <MemberAccessCard m={m} />
      </div>
    </>
  );
}
