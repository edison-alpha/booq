"use client";

import { toast } from "sonner";
import { useUpdatePrefs } from "@/lib/api/resources";
import type { Prefs } from "@/lib/api/types";
import { Toggle } from "@/components/toggle/toggle";
import { Card } from "@/components/card/card";
import { SectionHead } from "@/components/layout/section-head";
import { FormRow } from "@/components/label/field";

export function NotificationsCard({ prefs }: { prefs: Prefs }) {
  const up = useUpdatePrefs();
  const items: [keyof Prefs, string][] = [
    ["notifyFail", "A job fails"],
    ["notifyReady", "A short is ready to approve"],
    ["notifyBudget", "Credits drop under 10%"],
    ["weeklyDigest", "Weekly report"],
  ];
  return (
    <Card>
      <SectionHead title="Email me when" />
      {items.map(([k, t]) => (
        <FormRow
          key={k}
          label={t}
        >
          <Toggle
            label={t}
            checked={Boolean(prefs[k])}
            onChange={(v) => up.mutate({ [k]: v }, { onError: (e) => toast.error(e.message) })}
          />
        </FormRow>
      ))}
    </Card>
  );
}
