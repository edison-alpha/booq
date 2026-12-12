"use client";

import Link from "next/link";
import { type Channel } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Poster } from "@/components/media/poster";
import { Card } from "@/components/card/card";
import { ProgressBar } from "@/components/progress/progress-bar";
import { StatusPill } from "@/components/status-badge/status-pill";
import { STATUS } from "@/modules/Research/utils/constant";

export function ChannelCard({ c, onRefresh }: { c: Channel; onRefresh: () => void }) {
  const s = STATUS[c.status];
  return (
    <Card className="gap-3">
      <div className="flex items-center gap-3">
        <Poster
          seed={c.handle}
          width={44}
          height={44}
          radius={12}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <Link
            href={`/research/${c.id}`}
            className="truncate rounded font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue2"
          >
            {c.handle}
          </Link>
          <span className="flex items-center gap-1.5 text-xs text-t3">
            <PlatformLogos
              platforms={[c.platform]}
              size={12}
            />
            {c.niche}
          </span>
        </div>
        <StatusPill tone={s.tone}>{s.label}</StatusPill>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center text-[13px]">
        <div className="rounded-xl bg-s2 p-2">
          <b className="block">{c.followers}</b>
          <span className="text-[11px] text-t3">Pengikut</span>
        </div>
        <div className="rounded-xl bg-s2 p-2">
          <b className="block">{c.avgViews}</b>
          <span className="text-[11px] text-t3">Average views</span>
        </div>
        <div className="rounded-xl bg-s2 p-2">
          <b className="block">{c.cadence}</b>
          <span className="text-[11px] text-t3">Ritme</span>
        </div>
      </div>
      {c.status === "Researching" && <ProgressBar value={c.progress} />}
      <div className="flex items-center gap-2">
        <span className="flex-1 truncate text-xs text-t3">
          {c.format ? `Format: ${c.format}` : "Format unknown"}
        </span>
        {c.status !== "Private" && c.status !== "Analyzed" && (
          <Button
            size="sm"
            icon="refresh"
            onClick={onRefresh}
          >
            {c.status === "New posts" ? "Refresh" : "Start research"}
          </Button>
        )}
        <Link href={`/research/${c.id}`}>
          <Button size="sm">Laporan</Button>
        </Link>
      </div>
    </Card>
  );
}
