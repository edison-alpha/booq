"use client";

import { type Member } from "@/lib/api/types";
import { C } from "@/lib/pipeline-meta";
import { Chip } from "@/components/badge/chip";

export function TwoFactor({ v }: { v: Member["twoFactor"] }) {
  return v === "on" ? (
    <Chip color={C.green}>On</Chip>
  ) : v === "pending" ? (
    <Chip color={C.blue}>Invite pending</Chip>
  ) : (
    <Chip color={C.amber}>Off</Chip>
  );
}
