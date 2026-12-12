import type { Metadata } from "next";
import { Docs } from "@/modules/Docs/Docs";

export const metadata: Metadata = { title: "Docs" };

export default function DocsPage() {
  return <Docs />;
}
