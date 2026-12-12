import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useAssets, useDeleteAsset } from "@/lib/api/resources";
import { SORTS, TABS } from "@/modules/Assets/utils/constant";
import { sortAssets } from "@/modules/Assets/utils/helpers";

/** Assets with kind, folder, search and sort filters, plus multi-select and bulk delete. */
export function useAssetLibrary() {
  const query = useAssets();
  const remove = useDeleteAsset();
  const [view, setView] = useQueryState(
    "view",
    parseAsStringLiteral(["grid", "list"] as const).withDefault("grid"),
  );
  const [kind, setKind] = useQueryState("kind", parseAsStringLiteral(TABS).withDefault("All"));
  const [folder, setFolder] = useQueryState("folder", parseAsString);
  const [sort, setSort] = useState<(typeof SORTS)[number]>("Newest");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  const all = useMemo(() => query.data?.data ?? [], [query.data]);
  const list = useMemo(() => {
    const term = search.toLowerCase();
    const matches = all.filter(
      (a) =>
        (kind === "All" || a.kind === kind) &&
        (!folder || a.folder === folder) &&
        (!term || a.name.toLowerCase().includes(term)),
    );
    return sortAssets(matches, sort);
  }, [all, kind, folder, search, sort]);

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const deleteSelected = async () => {
    for (const id of selected)
      await remove.mutateAsync(id).catch((e: Error) => toast.error(e.message));
    toast.success(`${selected.length} deleted.`);
    setSelected([]);
  };

  return {
    query,
    list,
    countOf: (k: string) => (k === "All" ? all.length : all.filter((a) => a.kind === k).length),
    view,
    setView: (v: typeof view) => void setView(v),
    kind,
    setKind: (k: typeof kind) => void setKind(k),
    folder,
    setFolder: (f: string | null) => void setFolder(f),
    sort,
    setSort,
    search,
    setSearch,
    selected,
    toggle,
    clearSelection: () => setSelected([]),
    deleteSelected,
  };
}
