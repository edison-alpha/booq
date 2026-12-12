import type { Metadata } from "next";
import { Suspense } from "react";
import { InboxView } from "@/modules/Inbox/Inbox";

export const metadata: Metadata = { title: "Inbox" };

export default function InboxPage() {
  return (
    <Suspense>
      <InboxView />
    </Suspense>
  );
}
