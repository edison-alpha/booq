"use client";

import { toast } from "sonner";
import { useUpdatePrefs } from "@/lib/api/resources";
import type { Prefs, Workspace } from "@/lib/api/types";
import { Toggle } from "@/components/toggle/toggle";
import { Card } from "@/components/card/card";
import { Select } from "@/components/select/select";
import { SectionHead } from "@/components/layout/section-head";
import { Field } from "@/components/label/field";
import { TIMES } from "@/modules/Settings/utils/constant";
import { FormRow } from "@/components/label/field";

export function PostingCard({
  w,
  set,
  prefs,
}: {
  w: Workspace;
  set: <K extends keyof Workspace>(k: K, v: Workspace[K]) => void;
  prefs: Prefs;
}) {
  const up = useUpdatePrefs();
  const flip = (k: keyof Prefs) => (v: boolean) =>
    up.mutate({ [k]: v }, { onError: (e) => toast.error(e.message) });
  const times = w.postingTimes.join(" and ");
  return (
    <Card>
      <SectionHead title="Posting" />
      <Field
        label="Default times"
        htmlFor="ws-times"
      >
        <Select
          id="ws-times"
          variant="field"
          label="Default times"
          value={TIMES.includes(times) ? times : (TIMES[0] as string)}
          onChange={(v) =>
            set(
              "postingTimes",
              v === TIMES[0]
                ? ["19:00", "12:30"]
                : v === TIMES[2]
                  ? ["09:00"]
                  : ["Best times from analytics"],
            )
          }
          options={TIMES}
        />
      </Field>
      <FormRow
        label="Ask before the agent posts"
        hint="Posts wait in Needs approval until you approve them."
      >
        <Toggle
          label="Ask before the agent posts"
          checked={prefs.agentAskPost}
          onChange={flip("agentAskPost")}
        />
      </FormRow>
      <FormRow label="Ask before the agent spends credits">
        <Toggle
          label="Ask before the agent spends credits"
          checked={prefs.agentAskSpend}
          onChange={flip("agentAskSpend")}
        />
      </FormRow>
      <FormRow label="Agent can read comments and stats">
        <Toggle
          label="Agent can read comments and stats"
          checked={prefs.agentRead}
          onChange={flip("agentRead")}
        />
      </FormRow>
      <FormRow label="Agent can draft replies">
        <Toggle
          label="Agent can draft replies"
          checked={prefs.agentReply}
          onChange={flip("agentReply")}
        />
      </FormRow>
    </Card>
  );
}
