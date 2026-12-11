import type { Metadata } from "next";
import { Workspaces } from "@/components/workspaces/workspaces";

export const metadata: Metadata = { title: "Workspaces" };

export default function WorkspacesPage() {
  return <Workspaces />;
}
