import { cn } from "@/lib/cn";
import { Icon } from "@/components/icon/icon";
import { useAssets } from "@/lib/api/resources";
import { FOLDERS } from "@/modules/Assets/utils/constant";

type Props = { active: string | null; onPick: (folder: string | null) => void };

export function FolderGrid({ active, onPick }: Props) {
  const assets = useAssets().data?.data;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {FOLDERS.map(([name]) => (
        <button
          key={name}
          type="button"
          aria-pressed={active === name}
          onClick={() => onPick(active === name ? null : name)}
          className={cn(
            "flex items-center gap-3 rounded-2xl bg-s1 p-3 text-left transition hover:bg-s2",
            active === name && "ring-1 ring-blue",
          )}
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-s2">
            <Icon
              name="folder"
              size={18}
            />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[13px]">{name}</span>
            <span className="text-xs text-t3">
              {assets ? `${assets.filter((a) => a.folder === name).length} files` : "…"}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
