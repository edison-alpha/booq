import type { Metadata } from "next";
import { AgentView } from "@/modules/Agent/Agent";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return <AgentView />;
}
