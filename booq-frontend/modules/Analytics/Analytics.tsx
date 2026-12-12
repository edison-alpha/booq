"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { useAnalytics } from "@/lib/api/hooks";
import { RANGES } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { PageHead } from "@/components/layout/page-head";
import { Skeleton } from "@/components/loading/skeleton";
import { ErrorState } from "@/components/empty/error-state";
import { Select } from "@/components/select/select";
import { RANGE_LABEL, TABS, TAB_LABEL } from "@/modules/Analytics/utils/constant";
import { Kpi } from "@/components/card/kpi-card";
import { compact } from "@/modules/Analytics/utils/helpers";
import { Overview } from "@/modules/Analytics/components/overview";
import { Content } from "@/modules/Analytics/components/content";
import { Audience } from "@/modules/Analytics/components/audience";
import { AccountsTab } from "@/modules/Analytics/components/accounts-tab";

export function AnalyticsView() {
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("overview"));
  const [range, setRange] = useQueryState("range", parseAsStringLiteral(RANGES).withDefault("30d"));
  const q = useAnalytics(range);

  const exportJson = () => {
    if (!q.data) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(q.data, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `analytics-${range}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Laporan diunduh.");
  };

  let body: ReactNode;
  if (q.isPending) body = <Skeleton className="h-96" />;
  else if (q.isError)
    body = (
      <ErrorState
        message={q.error.message}
        onRetry={() => q.refetch()}
      />
    );
  else {
    const a = q.data;
    body = (
      <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi
            icon="eye"
            label="Total views"
            value={compact(a.kpis.views)}
            delta={a.kpis.viewsDelta}
          />
          <Kpi
            icon="users"
            label="Followers"
            value={compact(a.kpis.followers)}
            delta={a.kpis.followersDelta}
          />
          <Kpi
            icon="heart"
            label="Average engagement"
            value={`${a.kpis.engagement}%`}
            delta={a.kpis.engagementDelta}
          />
          <Kpi
            icon="film"
            label="Short terbit"
            value={String(a.kpis.published)}
            delta={a.kpis.publishedDelta}
          />
        </div>
        {tab === "overview" && <Overview a={a} />}
        {tab === "content" && <Content a={a} />}
        {tab === "audience" && <Audience a={a} />}
        {tab === "accounts" && <AccountsTab a={a} />}
      </>
    );
  }

  return (
    <>
      <PageHead
        title="Analytics"
        subtitle="Performance across accounts and workspaces. Figures here are sample data."
        actions={
          <>
            <Select
              label="Time range"
              value={range}
              onChange={(v) => void setRange(v)}
              options={RANGES.map((r) => ({ value: r, label: RANGE_LABEL[r] }))}
            />
            <Button
              icon="download"
              onClick={exportJson}
              disabled={!q.data}
            >
              Ekspor
            </Button>
          </>
        }
      />
      <div
        role="tablist"
        aria-label="Bagian analytics"
        className="flex gap-1 border-b border-white/5"
      >
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => void setTab(t)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-blue2",
              tab === t ? "border-blue text-t1" : "border-transparent text-t2 hover:text-t1",
            )}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>
      {body}
    </>
  );
}
