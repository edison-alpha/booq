import { type Role } from "@/lib/api/types";
import { C } from "@/lib/pipeline-meta";

export const ROLE_COLOR: Record<Role, string> = {
  Owner: C.violet,
  Admin: C.blue,
  Editor: C.green,
  Reviewer: C.amber,
};

export const TABS = ["Members", "Approvals", "Activity"] as const;

export const ACTIVITY: [string, string, string][] = [
  ["SL", "approved 3 shorts", "26 h ago"],
  ["DS", "asked for a revision on 3 hamster owner mistakes", "8 min ago"],
  ["AR", "started a video job for Corn snake", "2 h ago"],
  ["JK", "commented on Cat bed placement rules", "yesterday"],
];

export const MATRIX_ROLES = ["Admin", "Editor", "Reviewer"] as const;

/** What each role can do. 1 = allowed, 0 = not allowed. Columns follow MATRIX_ROLES. */
export const ROLE_MATRIX: [string, number, number, number][] = [
  ["Create shorts", 1, 1, 0],
  ["Approve posts", 1, 0, 1],
  ["Publish", 1, 0, 0],
  ["Spend budget", 1, 0, 0],
  ["See analytics", 1, 1, 1],
];
