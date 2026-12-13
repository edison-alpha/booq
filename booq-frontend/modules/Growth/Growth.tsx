"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useState } from "react";
import { toast } from "sonner";
import { useGrowth, useRemoveAccountReadings } from "@/lib/api/growth";
import { GROWTH_RANGES, type GrowthAccount } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { PageHead } from "@/components/layout/page-head";
import { SectionHead } from "@/components/layout/section-head";
import { Skeleton } from "@/components/loading/skeleton";
import { ConfirmDialog } from "@/components/modal/confirm-dialog";
import { Select } from "@/components/select/select";
import { AccountCard } from "@/modules/Growth/components/account-card";
import {
  HEADLINE,
  METRIC_LABEL,
  RANGE_OPTIONS,
  compact,
  signed,
  tone,
} from "@/modules/Growth/utils/helpers";

export function GrowthView() {
  const [range, setRange] = useQueryState(
    "range",
    parseAsStringLiteral(GROWTH_RANGES).withDefault("24h"),
  );
  const q = useGrowth(range);
  const remove = useRemoveAccountReadings();
  const [removing, setRemoving] = useState<GrowthAccount | null>(null);
  const g = q.data;

  return (
    <>
      <PageHead
        title="Growth"
        subtitle="How your accounts are growing, from the numbers your AI sends through MCP. A new reading shows up here within a couple of seconds."
        actions={
          <Select
            label="Time range"
            value={range}
            onChange={(v) => void setRange(v)}
            options={RANGE_OPTIONS}
          />
        }
      />
      <p
        className="-mt-2 text-xs text-t3"
        aria-live="off"
      >
        {g?.updatedAt
          ? `Newest reading ${new Date(g.updatedAt).toLocaleString("en-GB")}`
          : "Waiting for the first reading"}
      </p>

      {q.isPending && (
        <div
          aria-busy
          className="flex flex-col gap-4"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton
                key={i}
                className="h-24"
              />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        </div>
      )}
      {q.isError && !g && (
        <ErrorState
          message={q.error.message}
          onRetry={() => void q.refetch()}
        />
      )}
      {q.isError && g && (
        <p
          role="alert"
          className="text-[13px] text-red"
        >
          Live updates stopped: {q.error.message} Trying again every few seconds.
        </p>
      )}

      {g && g.accounts.length === 0 && (
        <EmptyState
          icon="chart"
          title={g.updatedAt ? "No readings in this range" : "No account numbers yet"}
          hint={
            g.updatedAt
              ? "Pick a longer range, or ask your AI to read the accounts again."
              : "Ask your AI to read your accounts and send the numbers with the record_account_metrics tool. They show up here within 3 seconds."
          }
        />
      )}

      {g && g.accounts.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HEADLINE.filter((m) => g.totals[m])
              .slice(0, 4)
              .map((m) => {
                const t = g.totals[m]!;
                return (
                  <Card key={m}>
                    <span className="text-xs text-t3">Total {METRIC_LABEL[m].toLowerCase()}</span>
                    <b
                      className="text-[26px] font-semibold leading-none"
                      title={t.value.toLocaleString("en-US")}
                    >
                      {compact(t.value)}
                    </b>
                    <span className={`text-xs ${tone(t.delta)}`}>
                      {t.delta === null ? "One reading so far" : `${signed(t.delta)} in this range`}
                    </span>
                  </Card>
                );
              })}
          </div>
          {g.insights.length > 0 && (
            <Card>
              <SectionHead
                title="What booq sees"
                subtitle="Worked out from the readings"
              />
              <ul className="flex flex-col gap-1.5 text-[13px] text-t2">
                {g.insights.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </Card>
          )}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {g.accounts.map((a) => (
              <AccountCard
                key={`${a.platform}|${a.handle.toLowerCase()}`}
                a={a}
                onRemove={() => setRemoving(a)}
              />
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove these readings?"
        confirmLabel="Remove readings"
        danger
        pending={remove.isPending}
        onConfirm={() =>
          removing &&
          remove.mutate(
            { platform: removing.platform, handle: removing.handle },
            {
              onSuccess: () => {
                toast.success("Readings removed.");
                setRemoving(null);
              },
              onError: (e) => toast.error(e.message),
            },
          )
        }
      >
        Every reading of @{removing?.handle} on {removing?.platform} is deleted, in every time
        range. Your AI can send new ones afterwards.
      </ConfirmDialog>
    </>
  );
}
