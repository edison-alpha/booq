"use client";

import { useState } from "react";
import { useChannels } from "@/lib/api/resources";
import { Button } from "@/components/button/button";
import { PageHead } from "@/components/layout/page-head";
import { AsyncGrid } from "@/components/loading/async-grid";
import { AddDialog } from "@/modules/Research/components/add-dialog";
import { ChannelCard } from "@/modules/Research/components/channel-card";
import { useRefresh } from "@/modules/Research/hooks/useRefresh";

export function ResearchView() {
  const query = useChannels();
  const refresh = useRefresh();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageHead
        title="Channel Research"
        subtitle="Study other channels: format, posting rhythm and the hook patterns that work."
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => setAdding(true)}
          >
            Add channel
          </Button>
        }
      />
      <AsyncGrid
        query={query}
        skeletonClass="h-44"
        empty={{
          icon: "radar",
          title: "No channels yet",
          hint: "Add a competitor or inspiration channel to analyze.",
          action: (
            <Button
              variant="primary"
              onClick={() => setAdding(true)}
            >
              Add channel
            </Button>
          ),
        }}
      >
        {(channels) =>
          channels.map((c) => (
            <ChannelCard
              key={c.id}
              c={c}
              onRefresh={() => refresh.run(c.id)}
            />
          ))
        }
      </AsyncGrid>
      <AddDialog
        open={adding}
        onClose={() => setAdding(false)}
      />
    </>
  );
}
