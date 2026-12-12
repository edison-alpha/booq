"use client";

import type { Workspace } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { ProgressBar } from "@/components/progress/progress-bar";
import { SectionHead } from "@/components/layout/section-head";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";

/** Spending limits for AI calls. The spend figure is added up from the calls the server recorded. */
export function BillingCards({
  w,
  set,
}: {
  w: Workspace;
  set: <K extends keyof Workspace>(k: K, v: Workspace[K]) => void;
}) {
  const num = (v: string) => (Number.isFinite(Number(v)) && v !== "" ? Math.max(0, Number(v)) : 0);
  return (
    <Card>
      <SectionHead
        title="Spending limits"
        subtitle={`$${w.spentMonthUsd.toFixed(2)} spent this month`}
      />
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field
          label="Daily limit (USD)"
          htmlFor="lim-day"
          hint="The agent and AI calls stop when a day reaches this."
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
  );
}
