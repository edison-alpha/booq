"use client";

import { useShorts } from "@/lib/api/hooks";
import { useMemberActivity } from "@/lib/api/projects";
import { useMember } from "@/lib/api/resources";
import { Kpi } from "@/components/card/kpi-card";
import { BackLink } from "@/components/layout/back-link";
import { Skeleton } from "@/components/loading/skeleton";
import { NotFound } from "@/components/not-found/not-found";
import { MemberAccessCard } from "@/modules/Team/components/member-access-card";
import { MemberCommentsCard } from "@/modules/Team/components/member-comments-card";
import { MemberHeader } from "@/modules/Team/components/member-header";
import { MemberShortsCard } from "@/modules/Team/components/member-shorts-card";
import { MemberWorkCard } from "@/modules/Team/components/member-work-card";

export function MemberDetail({ id }: { id: string }) {
  const query = useMember(id);
  const activity = useMemberActivity(id);
  const shorts = useShorts().data?.data ?? [];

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
  const a = activity.data;
  const count = (n: number | undefined) => (a ? String(n ?? 0) : "…");

  return (
    <>
      <BackLink href="/team">Team</BackLink>
      <MemberHeader m={m} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon="check"
          label="Open tasks"
          value={count(a?.openTasks)}
        />
        <Kpi
          icon="calendar"
          label="Completed this month"
          value={count(a?.doneThisMonth)}
        />
        <Kpi
          icon="message"
          label="Comments"
          value={count(a?.comments)}
        />
        <Kpi
          icon="film"
          label="Shorts owned"
          value={String(owned.length)}
        />
      </div>
      {activity.isError && (
        <p
          role="alert"
          className="text-[13px] text-red"
        >
          Their activity could not be loaded.{" "}
          <button
            type="button"
            onClick={() => void activity.refetch()}
            className="underline"
          >
            Try again
          </button>
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          {a && (
            <MemberWorkCard
              tasks={a.tasks}
              total={a.openTasks}
            />
          )}
          {a && (
            <MemberCommentsCard
              comments={a.recentComments}
              total={a.comments}
            />
          )}
          {owned.length > 0 && <MemberShortsCard shorts={owned} />}
        </div>
        <MemberAccessCard m={m} />
      </div>
    </>
  );
}
