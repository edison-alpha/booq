"use client";

import { useChannel } from "@/lib/api/resources";
import { ApiError } from "@/lib/api/error";
import { relative } from "@/lib/job-meta";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { BackLink } from "@/components/layout/back-link";
import { PageHead } from "@/components/layout/page-head";
import { Skeleton } from "@/components/loading/skeleton";
import { NotFound } from "@/components/not-found/not-found";
import { StatusPill } from "@/components/status-badge/status-pill";
import { ChannelActions } from "@/modules/Research/components/channel-actions";
import { ChannelBestTimes } from "@/modules/Research/components/channel-best-times";
import { ChannelIdeas } from "@/modules/Research/components/channel-ideas";
import { ChannelPatterns } from "@/modules/Research/components/channel-patterns";
import { ChannelSummary } from "@/modules/Research/components/channel-summary";
import { ChannelTopPosts } from "@/modules/Research/components/channel-top-posts";
import { STATUS } from "@/modules/Research/utils/constant";

export function ChannelReportView({ id }: { id: string }) {
  const query = useChannel(id);

  if (query.isPending) return <Skeleton className="h-96" />;
  if (query.error instanceof ApiError && query.error.status === 404) {
    return (
      <NotFound
        what="Channel"
        backHref="/research"
        backLabel="Research"
      />
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        message={query.error.message}
        onRetry={() => query.refetch()}
      />
    );
  }

  const channel = query.data;
  const status = STATUS[channel.status];
  const ready = channel.status === "Analyzed" || channel.status === "New posts";

  return (
    <>
      <BackLink href="/research">Research</BackLink>
      <div className="flex items-center gap-2">
        <PlatformLogos platforms={[channel.platform]} />
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
      </div>
      <PageHead
        title={channel.handle}
        subtitle={`${channel.niche} · ${channel.analyzedAt ? `analyzed ${relative(channel.analyzedAt)}` : "not analyzed yet"}`}
        actions={<ChannelActions channel={channel} />}
      />
      {channel.status === "Private" && (
        <EmptyState
          icon="lock"
          title="This account is private"
          hint="Research can only read public accounts."
        />
      )}
      {channel.status !== "Private" && !ready && (
        <EmptyState
          icon="radar"
          title="Report not ready"
          hint="Start research from the Research page. The report appears once posts are read."
        />
      )}
      {ready && (
        <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col gap-4">
            <ChannelTopPosts posts={channel.topPosts} />
            <ChannelIdeas ideas={channel.ideas} />
          </div>
          <div className="flex flex-col gap-4">
            <ChannelSummary channel={channel} />
            <ChannelPatterns patterns={channel.patterns} />
            <ChannelBestTimes times={channel.bestTimes} />
          </div>
        </div>
      )}
    </>
  );
}
