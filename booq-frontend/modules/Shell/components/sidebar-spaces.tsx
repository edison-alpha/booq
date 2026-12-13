"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { forwardRef, useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { toast } from "sonner";
import {
  useProjectActions,
  useProjects,
  useSpaceActions,
  useSpaces,
  useWorkspaceDocs,
  useDocActions,
} from "@/lib/api/projects";
import type { Folder, Project, ProjectDoc, Space } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { DropdownMenu } from "@/components/dropdown/dropdown-menu";
import { Icon } from "@/components/icon/icon";
import type { IconName } from "@/lib/icons";
import { EntityTile } from "@/components/icon/entity-icon";
import { ConfirmDialog } from "@/components/modal/confirm-dialog";
import { NameDialog } from "@/modules/Shell/components/name-dialog";
import { nav } from "@/modules/Shell/utils/constant";

type Dialog =
  | { t: "space" }
  | { t: "editSpace"; space: Space }
  | { t: "editList"; project: Project }
  | { t: "new"; kind: "list" | "folder" | "doc"; spaceId: string | null; folderId: string | null }
  | { t: "rename"; kind: "folder" | "list" | "doc"; id: string; name: string }
  | { t: "delete"; kind: "space" | "folder" | "list" | "doc"; id: string; name: string };

type Open = (d: Dialog) => void;

/** Where a list can be moved to: a space, or a folder inside one. */
type Place = { label: string; spaceId: string | null; folderId: string | null };
type Move = (projectId: string, place: Place) => void;

function Hover({ children }: { children: ReactNode }) {
  return (
    <span className="absolute right-1 flex items-center opacity-60 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
      {children}
    </span>
  );
}

/** Radix hands its trigger props and ref to this button, so it must forward both. */
const HoverButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: IconName }
>(function HoverButton({ label, icon, className, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cn(
        "grid size-6 place-items-center rounded-lg text-t3 outline-none hover:bg-s3 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2 data-[state=open]:bg-s3 data-[state=open]:text-t1",
        className,
      )}
    >
      <Icon
        name={icon}
        size={14}
      />
    </button>
  );
});

function ListRow({
  p,
  open,
  places,
  move,
}: {
  p: Project;
  open: Open;
  places: Place[];
  move: Move;
}) {
  const path = usePathname();
  const here = path === `/projects/${p.displayId}` || path.startsWith(`/projects/${p.displayId}/`);
  const { update } = useProjectActions();
  const archived = p.status === "archived";
  return (
    <div className="group relative flex items-center">
      <Link
        href={`/projects/${p.displayId}`}
        title={p.name}
        aria-current={here ? "page" : undefined}
        className={cn(
          nav,
          "h-7 min-h-7 w-full gap-2 pr-8 text-[13px]",
          here && "bg-s3 text-t1",
          archived && "opacity-60",
        )}
      >
        {p.icon ? (
          <EntityTile
            name={p.name}
            icon={p.icon}
            color={p.color}
            size={18}
            rounded="rounded-[5px]"
          />
        ) : (
          <i
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-[4px]"
            style={{ background: p.color }}
          />
        )}
        <span className="flex-1 truncate">{p.name}</span>
        <span className="text-xs text-t3 group-hover:hidden">
          {archived ? "Archived" : p.tasks - p.done || ""}
        </span>
      </Link>
      <Hover>
        <DropdownMenu
          align="end"
          trigger={
            <HoverButton
              label={`Options for ${p.name}`}
              icon="more"
            />
          }
          items={[
            {
              label: "Edit name, colour and icon",
              icon: "settings",
              onSelect: () => open({ t: "editList", project: p }),
            },
            {
              label: "Move to",
              icon: "folder",
              children: places.map((pl) => ({
                label: pl.label,
                trailing: pl.spaceId === p.spaceId && pl.folderId === p.folderId ? "✓" : undefined,
                onSelect: () => move(p.id, pl),
              })),
            },
            {
              label: archived ? "Restore" : "Archive",
              icon: "folder",
              onSelect: () =>
                update.mutate(
                  { id: p.id, status: archived ? "active" : "archived" },
                  {
                    onSuccess: () => toast.success(archived ? "List restored." : "List archived."),
                    onError: (e) => toast.error(e.message),
                  },
                ),
            },
            "separator",
            {
              label: "Delete",
              icon: "trash",
              tone: "danger",
              onSelect: () => open({ t: "delete", kind: "list", id: p.id, name: p.name }),
            },
          ]}
        />
      </Hover>
    </div>
  );
}

function DocRow({ d, open }: { d: ProjectDoc; open: Open }) {
  const path = usePathname();
  const here = path === `/doc/${d.id}`;
  return (
    <div className="group relative flex items-center">
      <Link
        href={`/doc/${d.id}`}
        title={d.title}
        aria-current={here ? "page" : undefined}
        className={cn(nav, "h-7 min-h-7 w-full gap-2 pr-8 text-[13px]", here && "bg-s3 text-t1")}
      >
        <Icon
          name="doc"
          size={15}
          className="shrink-0 text-t3"
        />
        <span className="flex-1 truncate">{d.title}</span>
      </Link>
      <Hover>
        <DropdownMenu
          align="end"
          trigger={
            <HoverButton
              label={`Options for ${d.title}`}
              icon="more"
            />
          }
          items={[
            {
              label: "Rename",
              icon: "settings",
              onSelect: () => open({ t: "rename", kind: "doc", id: d.id, name: d.title }),
            },
            {
              label: "Delete",
              icon: "trash",
              tone: "danger",
              onSelect: () => open({ t: "delete", kind: "doc", id: d.id, name: d.title }),
            },
          ]}
        />
      </Hover>
    </div>
  );
}

function FolderRow({
  folder,
  projects,
  docs,
  open,
  places,
  move,
}: {
  folder: Folder;
  projects: Project[];
  docs: ProjectDoc[];
  open: Open;
  places: Place[];
  move: Move;
}) {
  const [shut, setShut] = useState(false);
  return (
    <div>
      <div className="group relative flex items-center">
        <button
          type="button"
          onClick={() => setShut(!shut)}
          aria-expanded={!shut}
          className={cn(nav, "h-7 min-h-7 w-full gap-1.5 pr-14 text-[13px]")}
        >
          <Icon
            name="chevronRight"
            size={12}
            className={cn("text-t3 transition-transform", !shut && "rotate-90")}
          />
          <Icon
            name="folder"
            size={15}
            className="text-t3"
          />
          <span className="flex-1 truncate text-left">{folder.name}</span>
        </button>
        <Hover>
          <DropdownMenu
            align="end"
            trigger={
              <HoverButton
                label={`Options for ${folder.name}`}
                icon="more"
              />
            }
            items={[
              {
                label: "Rename",
                icon: "settings",
                onSelect: () =>
                  open({ t: "rename", kind: "folder", id: folder.id, name: folder.name }),
              },
              {
                label: "Delete",
                icon: "trash",
                tone: "danger",
                onSelect: () =>
                  open({ t: "delete", kind: "folder", id: folder.id, name: folder.name }),
              },
            ]}
          />
          <DropdownMenu
            align="end"
            trigger={
              <HoverButton
                label={`Add to ${folder.name}`}
                icon="plus"
              />
            }
            items={[
              {
                label: "List",
                icon: "jobs",
                onSelect: () =>
                  open({ t: "new", kind: "list", spaceId: folder.spaceId, folderId: folder.id }),
              },
              {
                label: "Doc",
                icon: "doc",
                onSelect: () =>
                  open({ t: "new", kind: "doc", spaceId: folder.spaceId, folderId: folder.id }),
              },
            ]}
          />
        </Hover>
      </div>
      {!shut && (
        <div className="ml-[14px] flex flex-col gap-px border-l border-white/5 pl-1.5">
          {projects.map((p) => (
            <ListRow
              key={p.id}
              p={p}
              open={open}
              places={places}
              move={move}
            />
          ))}
          {docs.map((d) => (
            <DocRow
              key={d.id}
              d={d}
              open={open}
            />
          ))}
          {!projects.length && !docs.length && (
            <p className="px-2 py-1 text-xs text-t3">Empty folder</p>
          )}
        </div>
      )}
    </div>
  );
}

function SpaceRow({
  space,
  folders,
  projects,
  docs,
  open,
  places,
  move,
}: {
  space: Space | null;
  folders: Folder[];
  projects: Project[];
  docs: ProjectDoc[];
  open: Open;
  places: Place[];
  move: Move;
}) {
  const [shut, setShut] = useState(false);
  const name = space?.name ?? "No space";
  const spaceId = space?.id ?? null;
  const loose = (f: { folderId: string | null }) =>
    !f.folderId || !folders.some((x) => x.id === f.folderId);
  const empty = !folders.length && !projects.length && !docs.length;
  return (
    <div>
      <div className="group relative flex items-center">
        <button
          type="button"
          onClick={() => setShut(!shut)}
          aria-expanded={!shut}
          className={cn(nav, "h-8 min-h-8 w-full gap-2 pr-14")}
        >
          <EntityTile
            name={name}
            icon={space?.icon ?? ""}
            color={space?.color ?? "#6b7280"}
          />
          <span className="flex-1 truncate text-left">{name}</span>
        </button>
        <Hover>
          {space && (
            <DropdownMenu
              align="end"
              trigger={
                <HoverButton
                  label={`Options for ${space.name}`}
                  icon="more"
                />
              }
              items={[
                {
                  label: "Edit name, colour and icon",
                  icon: "settings",
                  onSelect: () => open({ t: "editSpace", space }),
                },
                {
                  label: "Delete space",
                  icon: "trash",
                  tone: "danger",
                  onSelect: () =>
                    open({ t: "delete", kind: "space", id: space.id, name: space.name }),
                },
              ]}
            />
          )}
          <DropdownMenu
            align="end"
            trigger={
              <HoverButton
                label={`Add to ${name}`}
                icon="plus"
              />
            }
            items={[
              {
                label: "List",
                icon: "jobs",
                onSelect: () => open({ t: "new", kind: "list", spaceId, folderId: null }),
              },
              {
                label: "Folder",
                icon: "folder",
                hidden: !space,
                onSelect: () => open({ t: "new", kind: "folder", spaceId, folderId: null }),
              },
              {
                label: "Doc",
                icon: "doc",
                onSelect: () => open({ t: "new", kind: "doc", spaceId, folderId: null }),
              },
            ]}
          />
        </Hover>
      </div>
      {!shut && (
        <div className="mb-1 mt-0.5 flex flex-col gap-px rounded-xl bg-black/15 p-1 shadow-[inset_0_2px_8px_rgb(0_0_0/0.35),inset_0_0_0_1px_rgb(255_255_255/0.03)]">
          {folders.map((f) => (
            <FolderRow
              key={f.id}
              folder={f}
              projects={projects.filter((p) => p.folderId === f.id)}
              docs={docs.filter((d) => d.folderId === f.id)}
              open={open}
              places={places}
              move={move}
            />
          ))}
          {projects.filter(loose).map((p) => (
            <ListRow
              key={p.id}
              p={p}
              open={open}
              places={places}
              move={move}
            />
          ))}
          {docs.filter(loose).map((d) => (
            <DocRow
              key={d.id}
              d={d}
              open={open}
            />
          ))}
          {empty && <p className="px-2 py-1 text-xs text-t3">Nothing here yet</p>}
        </div>
      )}
    </div>
  );
}

/** Spaces with their folders, lists and docs, the way ClickUp lays them out. */
export function SidebarSpaces() {
  const router = useRouter();
  const spacesQ = useSpaces();
  const projectsQ = useProjects();
  const docsQ = useWorkspaceDocs();
  const actions = useSpaceActions();
  const projectActions = useProjectActions();
  const docActions = useDocActions();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  useEffect(() => {
    setShowArchived(localStorage.getItem("booq.showArchived") === "1");
  }, []);
  const toggleArchived = () => {
    localStorage.setItem("booq.showArchived", showArchived ? "0" : "1");
    setShowArchived(!showArchived);
  };

  const spaces = spacesQ.data?.spaces ?? [];
  const folders = spacesQ.data?.folders ?? [];
  const projects = (projectsQ.data?.data ?? []).filter(
    (p) => showArchived || p.status === "active",
  );
  const docs = (docsQ.data?.data ?? []).filter((d) => !d.projectId);
  const known = new Set(spaces.map((s) => s.id));
  const looseProjects = projects.filter((p) => !p.spaceId || !known.has(p.spaceId));
  const looseDocs = docs.filter((d) => !d.spaceId || !known.has(d.spaceId));
  const failed = spacesQ.isError || projectsQ.isError;
  const loading = spacesQ.isPending || projectsQ.isPending;

  const places: Place[] = [
    { label: "No space", spaceId: null, folderId: null },
    ...spaces.flatMap((s) => [
      { label: s.name, spaceId: s.id, folderId: null },
      ...folders
        .filter((f) => f.spaceId === s.id)
        .map((f) => ({ label: `${s.name} / ${f.name}`, spaceId: s.id, folderId: f.id })),
    ]),
  ];
  const move: Move = (id, pl) =>
    projectActions.update.mutate(
      { id, spaceId: pl.spaceId, folderId: pl.folderId },
      {
        onSuccess: () => toast.success(`Moved to ${pl.label}.`),
        onError: (e) => toast.error(e.message),
      },
    );
  const close = () => setDialog(null);
  const fail = (e: Error) => toast.error(e.message);

  const submitNew = ({ name, color, icon }: { name: string; color: string; icon: string }) => {
    if (dialog?.t === "space")
      return actions.createSpace.mutate({ name, color, icon }, { onSuccess: close, onError: fail });
    if (dialog?.t === "editSpace")
      return actions.updateSpace.mutate(
        { id: dialog.space.id, name, color, icon },
        { onSuccess: close, onError: fail },
      );
    if (dialog?.t === "editList")
      return projectActions.update.mutate(
        { id: dialog.project.id, name, color, icon },
        { onSuccess: close, onError: fail },
      );
    if (dialog?.t === "new") {
      const { kind, spaceId, folderId } = dialog;
      if (kind === "folder" && spaceId)
        return actions.createFolder.mutate({ spaceId, name }, { onSuccess: close, onError: fail });
      if (kind === "list")
        return projectActions.create.mutate(
          { name, color, icon, spaceId, folderId },
          {
            onSuccess: (p) => {
              close();
              router.push(`/projects/${p.displayId}`);
            },
            onError: fail,
          },
        );
      if (kind === "doc")
        return actions.createDoc.mutate(
          { title: name, spaceId, folderId },
          {
            onSuccess: (d) => {
              close();
              router.push(`/doc/${d.id}`);
            },
            onError: fail,
          },
        );
    }
    if (dialog?.t === "rename") {
      const { kind, id } = dialog;
      const opts = { onSuccess: close, onError: fail };
      if (kind === "folder") return actions.renameFolder.mutate({ id, name }, opts);
      if (kind === "list") return projectActions.update.mutate({ id, name }, opts);
      return docActions.update.mutate({ id, title: name }, opts);
    }
  };

  const confirmDelete = () => {
    if (dialog?.t !== "delete") return;
    const { kind, id } = dialog;
    const opts = {
      onSuccess: () => {
        close();
        toast.success("Deleted.");
      },
      onError: fail,
    };
    if (kind === "space") return actions.removeSpace.mutate(id, opts);
    if (kind === "folder") return actions.removeFolder.mutate(id, opts);
    if (kind === "list") return projectActions.remove.mutate(id, opts);
    return docActions.remove.mutate(id, opts);
  };

  const pending =
    actions.createSpace.isPending ||
    actions.updateSpace.isPending ||
    actions.createFolder.isPending ||
    actions.createDoc.isPending ||
    actions.renameFolder.isPending ||
    projectActions.create.isPending ||
    projectActions.update.isPending ||
    docActions.update.isPending;

  type Cfg = {
    title: string;
    label: string;
    submit: string;
    initial?: string;
    color?: string;
    icon?: string;
  };
  const nameDialog: Cfg | null = (() => {
    if (!dialog || dialog.t === "delete") return null;
    if (dialog.t === "space")
      return { title: "New space", label: "Space name", submit: "Create space", color: "#3b82f6" };
    if (dialog.t === "editSpace")
      return {
        title: "Edit space",
        label: "Space name",
        submit: "Save",
        initial: dialog.space.name,
        color: dialog.space.color,
        icon: dialog.space.icon,
      };
    if (dialog.t === "editList")
      return {
        title: "Edit list",
        label: "List name",
        submit: "Save",
        initial: dialog.project.name,
        color: dialog.project.color,
        icon: dialog.project.icon,
      };
    if (dialog.t === "rename")
      return {
        title: `Rename ${dialog.kind}`,
        label: "Name",
        submit: "Save",
        initial: dialog.name,
      };
    if (dialog.kind === "list")
      return { title: "New list", label: "List name", submit: "Create list", color: "#3b82f6" };
    return {
      title: dialog.kind === "folder" ? "New folder" : "New doc",
      label: dialog.kind === "doc" ? "Doc title" : "Folder name",
      submit: "Create",
    };
  })();

  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center px-2.5 pb-1 pt-3 text-xs text-t3">
        <span className="flex-1">Spaces</span>
        <DropdownMenu
          align="end"
          trigger={
            <HoverButton
              label="Spaces options"
              icon="more"
            />
          }
          items={[
            { label: "New space", icon: "plus", onSelect: () => setDialog({ t: "space" }) },
            "separator",
            {
              label: "Show archived lists",
              icon: "folder",
              trailing: showArchived ? "✓" : undefined,
              onSelect: toggleArchived,
            },
          ]}
        />
        <button
          type="button"
          aria-label="New space"
          title="New space"
          onClick={() => setDialog({ t: "space" })}
          className="grid size-6 place-items-center rounded-lg outline-none hover:bg-s2 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <Icon
            name="plus"
            size={14}
          />
        </button>
      </div>
      {loading && <span className="px-2.5 py-1 text-xs text-t3">Loading spaces…</span>}
      {failed && (
        <button
          type="button"
          onClick={() => {
            void spacesQ.refetch();
            void projectsQ.refetch();
          }}
          className="px-2.5 py-1 text-left text-xs text-red underline"
        >
          Spaces did not load. Try again
        </button>
      )}
      {!loading && !failed && spaces.length === 0 && looseProjects.length === 0 && (
        <button
          type="button"
          onClick={() => setDialog({ t: "space" })}
          className="px-2.5 py-1 text-left text-xs text-t3 hover:text-t1"
        >
          No spaces yet. Create one
        </button>
      )}
      {spaces.map((s) => (
        <SpaceRow
          key={s.id}
          space={s}
          folders={folders.filter((f) => f.spaceId === s.id)}
          projects={projects.filter((p) => p.spaceId === s.id)}
          docs={docs.filter((d) => d.spaceId === s.id)}
          open={setDialog}
          places={places}
          move={move}
        />
      ))}
      {(looseProjects.length > 0 || looseDocs.length > 0) && (
        <SpaceRow
          space={null}
          folders={[]}
          projects={looseProjects}
          docs={looseDocs}
          open={setDialog}
          places={places}
          move={move}
        />
      )}
      {nameDialog && (
        <NameDialog
          key={dialog?.t}
          title={nameDialog.title}
          label={nameDialog.label}
          initial={nameDialog.initial ?? ""}
          initialColor={nameDialog.color}
          initialIcon={nameDialog.icon}
          submitLabel={nameDialog.submit}
          pending={pending}
          onSubmit={submitNew}
          onClose={close}
        />
      )}
      <ConfirmDialog
        open={dialog?.t === "delete"}
        onOpenChange={(o) => !o && close()}
        title={dialog?.t === "delete" ? `Delete ${dialog.name}?` : "Delete"}
        confirmLabel="Delete"
        danger
        pending={false}
        onConfirm={confirmDelete}
      >
        {dialog?.t === "delete" && dialog.kind === "space"
          ? "Its folders are removed. Its lists and docs move to No space."
          : dialog?.t === "delete" && dialog.kind === "folder"
            ? "The folder is removed. Its lists and docs move up to the space."
            : dialog?.t === "delete" && dialog.kind === "list"
              ? "The list, its tasks, comments and docs are deleted. Attached files stay in the library."
              : "The doc is deleted for everyone in this workspace."}
      </ConfirmDialog>
    </div>
  );
}
