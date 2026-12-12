"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import { useMembers, useUpdatePrefs } from "@/lib/api/resources";
import type { Prefs } from "@/lib/api/types";
import { Toggle } from "@/components/toggle/toggle";
import { Card } from "@/components/card/card";
import { Chip } from "@/components/badge/chip";
import { SectionHead } from "@/components/layout/section-head";
import { FormRow } from "@/components/label/field";

export function SecurityCard({ prefs }: { prefs: Prefs }) {
  const up = useUpdatePrefs();
  const members = useMembers();
  const off = useMemo(
    () => (members.data?.data ?? []).filter((m) => m.twoFactor === "off"),
    [members.data],
  );
  return (
    <Card>
      <SectionHead title="Security" />
      <FormRow label="Require two-step sign-in for everyone">
        <Toggle
          label="Require two-step sign-in for everyone"
          checked={Boolean(prefs.require2fa)}
          onChange={(v) => up.mutate({ require2fa: v }, { onError: (e) => toast.error(e.message) })}
        />
      </FormRow>
      <FormRow
        label="Sign in with Google"
        hint="Google is the only way to sign in to booq."
      >
        <Chip tone="green">Always on</Chip>
      </FormRow>
      <span className="text-xs text-t3">
        {off.length
          ? `${off.map((m) => m.name.split(" ")[0]).join(", ")} ${off.length === 1 ? "has" : "have"} two-step sign-in off.`
          : "Everyone has two-step sign-in on."}
      </span>
    </Card>
  );
}
