import { formatDistanceToNowStrict } from "date-fns";
import { type Member } from "@/lib/api/types";

export const ago = (iso: string) =>
  Date.now() - new Date(iso).getTime() < 60_000
    ? "just now"
    : `${formatDistanceToNowStrict(new Date(iso))} ago`;

export const first = (m: Pick<Member, "name">) => m.name.split(" ")[0];

export const approvedThisMonth = (memberId: string) =>
  memberId === "SL" ? 9 : memberId === "AR" ? 14 : 3;

export const commentCount = (memberId: string) => (memberId === "DS" ? 21 : 6);
