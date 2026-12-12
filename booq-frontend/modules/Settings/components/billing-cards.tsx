"use client";

import { toast } from "sonner";
import { useMembers } from "@/lib/api/resources";
import type { Workspace } from "@/lib/api/types";
import { Button, IconButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Card } from "@/components/card/card";
import { ProgressBar } from "@/components/progress/progress-bar";
import { SectionHead } from "@/components/layout/section-head";
import { INVOICES, USAGE } from "@/modules/Settings/utils/constant";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";

export function BillingCards({
  w,
  set,
}: {
  w: Workspace;
  set: <K extends keyof Workspace>(k: K, v: Workspace[K]) => void;
}) {
  const members = useMembers();
  const seats = members.data?.data.length ?? 0;
  const usage: [string, number, number, string][] = [
    ["Credits", ...USAGE.credits, ""],
    ["Render minutes", ...USAGE.minutes, " min"],
    ["Storage", ...USAGE.storage, " GB"],
    ["Seats", seats, 5, ""],
  ];
  const num = (v: string) => (Number.isFinite(Number(v)) && v !== "" ? Math.max(0, Number(v)) : 0);
  return (
    <>
      <Card>
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-s3 text-blue2">
            <Icon
              name="star"
              size={18}
            />
          </span>
          <span className="flex flex-1 flex-col">
            <b>Pro plan</b>
            <span className="text-xs text-t3">$49 a month · renews Jan 4, 2027</span>
          </span>
          <Button
            size="sm"
            onClick={() => toast.info("Plan changes are not available in the demo.")}
          >
            Change plan
          </Button>
        </div>
      </Card>
      <Card>
        <SectionHead title="Usage this month" />
        {usage.map(([t, u, cap, s]) => (
          <div
            key={t}
            className="flex flex-col gap-1.5"
          >
            <div className="flex text-[13px]">
              <span className="flex-1 text-t2">{t}</span>
              <b>
                {u.toLocaleString("en-US")}
                {s} of {cap.toLocaleString("en-US")}
                {s}
              </b>
            </div>
            <ProgressBar
              value={u / cap}
              tone={u / cap > 0.85 ? "amber" : "blue"}
            />
          </div>
        ))}
      </Card>
      <Card>
        <SectionHead
          title="Spending limits"
          subtitle={`$${w.spentMonthUsd.toFixed(2)} spent this month`}
        />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field
            label="Daily limit (USD)"
            htmlFor="lim-day"
            hint="The agent stops and asks when a day reaches this."
          >
            <TextInput
              id="lim-day"
              type="number"
              min={0}
              value={w.dailyBudgetUsd}
              onChange={(e) => set("dailyBudgetUsd", num(e.target.value))}
            />
          </Field>
          <Field
            label="Monthly limit (USD)"
            htmlFor="lim-month"
            hint="Must be at least the daily limit."
          >
            <TextInput
              id="lim-month"
              type="number"
              min={0}
              value={w.monthlyBudgetUsd}
              onChange={(e) => set("monthlyBudgetUsd", num(e.target.value))}
            />
          </Field>
        </div>
        <ProgressBar
          value={w.monthlyBudgetUsd ? w.spentMonthUsd / w.monthlyBudgetUsd : 0}
          tone={w.spentMonthUsd / (w.monthlyBudgetUsd || 1) > 0.85 ? "amber" : "blue"}
        />
      </Card>
      <Card flush>
        <div className="p-5 pb-2">
          <SectionHead title="Invoices" />
        </div>
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-xs text-t3">
              <th className="px-5 py-2 font-medium">Date</th>
              <th className="px-2 py-2 font-medium">Item</th>
              <th className="px-2 py-2 text-right font-medium">Amount</th>
              <th className="w-14 px-5" />
            </tr>
          </thead>
          <tbody>
            {INVOICES.map(([d, item, amt]) => (
              <tr
                key={d}
                className="border-t border-line"
              >
                <td className="px-5 py-3">{d}</td>
                <td className="px-2 py-3">{item}</td>
                <td className="px-2 py-3 text-right tabular-nums">{amt}</td>
                <td className="px-5 py-2 text-right">
                  <IconButton
                    icon="download"
                    label={`Download invoice ${d}`}
                    tone="plain"
                    small
                    onClick={() => toast.info("Invoices are sample data in the demo.")}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
