import { PLATFORMS, type Platform } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { PlatformLogos } from "@/components/icon/platform-logos";

type Props = { active: Platform[]; onToggle: (platform: Platform) => void };

export function PlatformFilter({ active, onToggle }: Props) {
  return (
    <div
      className="flex flex-wrap gap-1"
      role="group"
      aria-label="Filter platform"
    >
      {PLATFORMS.map((p) => (
        <button
          key={p}
          type="button"
          aria-label={p}
          aria-pressed={active.includes(p)}
          onClick={() => onToggle(p)}
          className={cn(
            "grid size-8 place-items-center rounded-full transition",
            active.includes(p) ? "bg-blue/25 ring-1 ring-blue2" : "bg-s2 hover:bg-s3",
          )}
        >
          <PlatformLogos
            platforms={[p]}
            size={16}
          />
        </button>
      ))}
    </div>
  );
}
