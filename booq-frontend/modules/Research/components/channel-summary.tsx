import type { ChannelReport } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { KV } from "@/components/layout/kv";
import { SectionHead } from "@/components/layout/section-head";

export function ChannelSummary({ channel }: { channel: ChannelReport }) {
  return (
    <Card>
      <SectionHead title="Ringkasan" />
      <KV label="Followers">{channel.followers}</KV>
      <KV label="Average">{channel.avgViews}</KV>
      <KV label="Ritme">{channel.cadence}</KV>
      <KV label="Format">{channel.format}</KV>
    </Card>
  );
}
