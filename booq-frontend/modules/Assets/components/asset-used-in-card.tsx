import Link from "next/link";
import type { Short } from "@/lib/api/types";
import { STAGE_COLOR } from "@/lib/pipeline-meta";
import { Card } from "@/components/card/card";

export function AssetUsedInCard({ shorts }: { shorts: Short[] }) {
  return (
    <Card>
      <h2 className="text-[15px] font-bold">Used in</h2>
      {shorts.length ? (
        shorts.map((s) => (
          <Link
            key={s.id}
            href={`/shorts/${s.id}`}
            className="flex items-center gap-3 text-[13px] hover:underline"
          >
            <span className="flex-1">{s.title}</span>
            <span className="inline-flex items-center gap-1.5 text-xs text-t2">
              <i
                className="size-2 rounded-full"
                style={{ background: STAGE_COLOR[s.stage] }}
              />
              {s.stage}
            </span>
          </Link>
        ))
      ) : (
        <span className="text-[13px] text-t3">Not used in any short yet.</span>
      )}
    </Card>
  );
}
