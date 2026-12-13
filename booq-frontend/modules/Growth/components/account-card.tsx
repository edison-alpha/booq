"use client";

import { Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/card/card";
import { IconButton } from "@/components/button/button";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { relative } from "@/lib/job-meta";
import type { GrowthAccount, GrowthMetric } from "@/lib/api/types";
import { TOOLTIP } from "@/modules/Analytics/utils/constant";
import { Chart } from "@/modules/Analytics/shared/chart";
import {
  HEADLINE,
  METRIC_LABEL,
  changeText,
  compact,
  signed,
  tone,
} from "@/modules/Growth/utils/helpers";

/** The number the card is about: followers when there are some, else the first number that was sent. */
const mainOf = (a: GrowthAccount): GrowthMetric =>
  (a.latest.followers !== undefined
    ? "followers"
    : HEADLINE.find((m) => a.latest[m] !== undefined)) ?? "followers";

export function AccountCard({ a, onRemove }: { a: GrowthAccount; onRemove: () => void }) {
  const main = mainOf(a);
  const c = a.change[main];
  const points = a.series.flatMap((p) =>
    p[main] === undefined ? [] : [{ t: new Date(p.at).getTime(), v: p[main] as number }],
  );
  const others = HEADLINE.filter((m) => m !== main && a.latest[m] !== undefined);
  return (
    <Card>
      <div className="flex items-center gap-2">
        <PlatformLogos
          platforms={[a.platform]}
          size={18}
        />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[15px]">@{a.handle}</b>
          <span className="block text-xs text-t3">
            {a.platform} · {a.readings} {a.readings === 1 ? "reading" : "readings"} · last{" "}
            {relative(a.lastAt)}
          </span>
        </span>
        <IconButton
          icon="trash"
          label={`Remove the readings of ${a.handle} on ${a.platform}`}
          tone="plain"
          small
          onClick={onRemove}
        />
      </div>
      <div className="flex items-baseline gap-2">
        <b className="text-[28px] font-semibold leading-none">
          {a.latest[main]!.toLocaleString("en-US")}
        </b>
        <span className="text-[13px] text-t3">{METRIC_LABEL[main].toLowerCase()}</span>
      </div>
      <span className={`text-[13px] ${tone(c?.delta)}`}>
        {c ? changeText(c) : "One reading so far. Send another to see growth."}
      </span>
      {points.length > 1 && (
        <Chart
          label={`${METRIC_LABEL[main]} of ${a.handle} on ${a.platform} over the period`}
          height={96}
        >
          <LineChart data={points}>
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              hide
            />
            <YAxis
              domain={["dataMin", "dataMax"]}
              hide
            />
            <Tooltip
              {...TOOLTIP}
              formatter={(v) => [Number(v).toLocaleString("en-US"), METRIC_LABEL[main]]}
              labelFormatter={(t) => new Date(Number(t)).toLocaleString("en-GB")}
            />
            <Line
              dataKey="v"
              stroke="#0052FF"
              strokeWidth={2}
              dot={points.length < 12}
              isAnimationActive={false}
            />
          </LineChart>
        </Chart>
      )}
      {others.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-white/5 pt-3 text-[13px] sm:grid-cols-3">
          {others.map((m) => (
            <div key={m}>
              <dt className="text-xs text-t3">{METRIC_LABEL[m]}</dt>
              <dd className="flex items-baseline gap-1.5">
                <b>{compact(a.latest[m]!)}</b>
                {a.change[m] && (
                  <span className={`text-xs ${tone(a.change[m]!.delta)}`}>
                    {signed(a.change[m]!.delta)}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}
