import type { Metadata } from "next";
import { Workspaces } from "@/modules/Workspaces/Workspaces";

export const metadata: Metadata = { title: "Workspaces" };

export default function WorkspacesPage() {
  return <Workspaces />;
}
