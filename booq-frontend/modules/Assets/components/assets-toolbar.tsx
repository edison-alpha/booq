import { SearchInput } from "@/components/input/search-input";
import { Select } from "@/components/select/select";
import { Tabs } from "@/components/tabs/tabs";
import type { useAssetLibrary } from "@/modules/Assets/hooks/useAssetLibrary";
import { FOLDERS, SORTS, TABS } from "@/modules/Assets/utils/constant";
import { tabLabel } from "@/modules/Assets/utils/helpers";

const ANY_FOLDER = "Any series";

export function AssetsToolbar({ lib }: { lib: ReturnType<typeof useAssetLibrary> }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tabs
        label="Type"
        value={lib.kind}
        onChange={lib.setKind}
        items={TABS.map((t) => ({ value: t, label: tabLabel(t), count: lib.countOf(t) }))}
      />
      <span className="flex-1" />
      <Select
        label="Folder"
        value={lib.folder ?? ANY_FOLDER}
        onChange={(v) => lib.setFolder(v === ANY_FOLDER ? null : v)}
        options={[ANY_FOLDER, ...FOLDERS.map((f) => f[0])]}
      />
      <Select
        label="Sort"
        value={lib.sort}
        onChange={lib.setSort}
        options={SORTS.map((o) => ({ value: o, label: `Sort: ${o}` }))}
      />
      <SearchInput
        label="Search assets"
        placeholder="Search assets"
        value={lib.search}
        onChange={(e) => lib.setSearch(e.target.value)}
        className="w-48"
        inputClassName="bg-s1"
      />
    </div>
  );
}
