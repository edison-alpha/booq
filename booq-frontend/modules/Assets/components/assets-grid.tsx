import Link from "next/link";
import type { Asset } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Chip } from "@/components/badge/chip";
import { Card } from "@/components/card/card";
import { Checkbox } from "@/components/checkbox/checkbox";
import { Thumb } from "@/modules/Assets/components/thumb";
import { KIND_COLOR } from "@/modules/Assets/utils/constant";

type Props = { assets: Asset[]; selected: string[]; onToggle: (id: string) => void };

export function AssetsGrid({ assets, selected, onToggle }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-4">
      {assets.map((a) => (
        <Card
          key={a.id}
          className={cn(
            "gap-2.5 p-3 transition hover:bg-s2",
            selected.includes(a.id) && "ring-1 ring-blue",
          )}
        >
          <Link
            href={`/assets/${a.id}`}
            aria-label={`Open ${a.name}`}
          >
            <Thumb a={a} />
          </Link>
          <div className="flex items-center gap-2 text-[13px]">
            <Checkbox
              label={`Select ${a.name}`}
              checked={selected.includes(a.id)}
              onChange={() => onToggle(a.id)}
            />
            <Link
              href={`/assets/${a.id}`}
              className="min-w-0 flex-1 truncate font-medium hover:underline"
            >
              {a.name}
            </Link>
          </div>
          <div className="flex items-center gap-2 text-xs text-t3">
            <Chip color={KIND_COLOR[a.kind]}>{a.kind === "Brand" ? "Brand kit" : a.kind}</Chip>
            <span className="truncate">
              {a.size}
              {a.meta ? ` · ${a.meta}` : ""}
            </span>
          </div>
        </Card>
      ))}
    </div>
  );
}
