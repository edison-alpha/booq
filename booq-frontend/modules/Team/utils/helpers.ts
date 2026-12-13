import { formatDistanceToNowStrict } from "date-fns";
import { type Member } from "@/lib/api/types";

export const ago = (iso: string) =>
  Date.now() - new Date(iso).getTime() < 60_000
    ? "just now"
    : `${formatDistanceToNowStrict(new Date(iso))} ago`;

export const first = (m: Pick<Member, "name">) => m.name.split(" ")[0];
