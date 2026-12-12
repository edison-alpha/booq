"use client";

import { useRouter } from "next/navigation";
import { useWorkspaces } from "@/lib/api/resources";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { DropdownMenu } from "@/components/dropdown/dropdown-menu";
import { Icon } from "@/components/icon/icon";
import { WorkspaceTile } from "@/modules/Shell/components/workspace-tile";
import { useAccountCount } from "@/modules/Shell/hooks/useNavCounts";

export function WorkspaceMenu() {
  const router = useRouter();
  const { workspace, setWorkspace, openModal, collapsed } = useUi();
  const workspaces = useWorkspaces().data?.data ?? [];
  const accounts = useAccountCount();
  const current = workspaces.find((w) => w.name === workspace);

  return (
    <DropdownMenu
      align="start"
      trigger={
        <button
          type="button"
          title="Switch workspace"
          className={cn(
            "flex w-full shrink-0 items-center gap-2.5 rounded-xl bg-s1 p-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-blue2",
            collapsed && "lg:size-10 lg:justify-center lg:rounded-[14px] lg:bg-transparent lg:p-0",
          )}
        >
          <WorkspaceTile name={workspace} />
          <span
            className={cn("flex min-w-0 flex-1 flex-col leading-tight", collapsed && "lg:hidden")}
          >
            <b className="truncate text-[13px]">{workspace}</b>
            <small className="truncate text-[11px] text-t3">
              {accounts} accounts · {current?.members ?? 1} members
            </small>
          </span>
          <Icon
            name="sort"
            size={14}
            className={cn("text-t3", collapsed && "lg:hidden")}
          />
        </button>
      }
      items={[
        ...workspaces.map((w) => ({
          label: w.name,
          leading: (
            <WorkspaceTile
              name={w.name}
              size={24}
            />
          ),
          trailing:
            w.name === workspace ? (
              <Icon
                name="check"
                size={14}
                className="text-blue2"
              />
            ) : null,
          onSelect: () => setWorkspace(w.name),
        })),
        "separator" as const,
        { icon: "plus", label: "New workspace", onSelect: () => openModal("newworkspace") },
        { icon: "settings", label: "Workspace settings", onSelect: () => router.push("/settings") },
        { icon: "building", label: "All workspaces", onSelect: () => router.push("/workspaces") },
      ]}
    />
  );
}
