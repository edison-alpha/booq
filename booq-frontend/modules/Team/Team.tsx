"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useUi } from "@/lib/stores/ui-store";
import { Button } from "@/components/button/button";
import { ErrorState } from "@/components/empty/error-state";
import { PageHead } from "@/components/layout/page-head";
import { Skeleton } from "@/components/loading/skeleton";
import { Tabs } from "@/components/tabs/tabs";
import { ActivityCard } from "@/modules/Team/components/activity-card";
import { ApprovalsGrid } from "@/modules/Team/components/approvals-grid";
import { MembersCard } from "@/modules/Team/components/members-card";
import { RoleMatrixCard } from "@/modules/Team/components/role-matrix-card";
import { TwoFactorWarning } from "@/modules/Team/components/two-factor-warning";
import { useTeamMembers } from "@/modules/Team/hooks/useTeamMembers";
import { TABS } from "@/modules/Team/utils/constant";

export function Team() {
  const openModal = useUi((u) => u.openModal);
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("Members"));
  const team = useTeamMembers();
  const { query } = team;

  return (
    <>
      <PageHead
        title="Team"
        subtitle="People who can work in this workspace."
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => openModal("invite")}
          >
            Invite people
          </Button>
        }
      />
      <Tabs
        label="Team"
        value={tab}
        onChange={(v) => void setTab(v)}
        items={[
          { value: "Members", label: "Members", count: team.all.length },
          { value: "Approvals", label: "Approvals", count: team.approvals.length },
          { value: "Activity", label: "Activity" },
        ]}
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          {query.isPending && <Skeleton className="h-64" />}
          {query.isError && (
            <ErrorState
              message={query.error.message}
              onRetry={() => query.refetch()}
            />
          )}
          {query.isSuccess && tab === "Members" && (
            <MembersCard
              members={team.members}
              search={team.search}
              onSearch={team.setSearch}
            />
          )}
          {query.isSuccess && tab === "Approvals" && <ApprovalsGrid shorts={team.approvals} />}
          {query.isSuccess && tab === "Activity" && <ActivityCard members={team.all} />}
          <TwoFactorWarning members={team.withoutTwoFactor} />
        </div>
        <RoleMatrixCard />
      </div>
    </>
  );
}
