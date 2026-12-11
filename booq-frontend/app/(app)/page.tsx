import type { Metadata } from "next";
import { AgentView } from "@/components/agent/agent";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return <AgentView />;
}
