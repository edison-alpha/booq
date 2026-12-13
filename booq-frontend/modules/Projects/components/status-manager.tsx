"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useStatusActions } from "@/lib/api/projects";
import type { StatusGroup, TaskStatusDef } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { STATUS_GLYPHS, StatusGlyph } from "@/components/icon/status-glyph";
import { TextInput } from "@/components/input/text-input";
import { ConfirmDialog } from "@/components/modal/confirm-dialog";
import { Modal } from "@/components/modal/modal";
import { Select } from "@/components/select/select";
import { GROUPS, STATUS_COLORS } from "@/modules/Projects/utils/meta";

export function ColorChoices({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-s2 px-3 py-2.5">
      {STATUS_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Colour ${c}`}
          aria-pressed={value.toLowerCase() === c}
          onClick={() => onPick(c)}
          className={cn(
            "size-6 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue2",
            value.toLowerCase() === c && "ring-2 ring-white",
          )}
          style={{ background: c }}
        />
      ))}
      <label className="ml-1 flex items-center gap-1.5 text-xs text-t3">
        Custom
        <input
          type="color"
          aria-label="Custom colour"
          value={value}
          onChange={(e) => onPick(e.target.value)}
          className="size-6 cursor-pointer rounded-full border-0 bg-transparent p-0"
        />
      </label>
    </div>
  );
}

export function IconChoices({
  value,
  color,
  group,
  onPick,
}: {
  value: string;
  color: string;
  group: StatusGroup;
  onPick: (icon: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-s2 px-3 py-2.5">
      <span className="mr-1 text-xs text-t3">Icon</span>
      {STATUS_GLYPHS.map((g) => (
        <button
          key={g.key}
          type="button"
          title={g.label}
          aria-label={g.label}
          aria-pressed={value === g.key}
          onClick={() => onPick(g.key)}
          className={cn(
            "grid size-8 place-items-center rounded-lg outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2",
            value === g.key && "bg-s3 ring-2 ring-white/70",
          )}
        >
          <StatusGlyph
            icon={g.key}
            group={group}
            color={color}
            size={18}
          />
        </button>
      ))}
      <button
        type="button"
        onClick={() => onPick("")}
        className="ml-1 rounded-lg px-2 py-1 text-xs text-t3 outline-none hover:bg-s3 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2"
      >
        Default
      </button>
    </div>
  );
}

function Row({ s, count, onRemove }: { s: TaskStatusDef; count: number; onRemove: () => void }) {
  const { update } = useStatusActions();
  const [name, setName] = useState(s.name);
  const [colors, setColors] = useState(false);
  const fail = (e: Error) => {
    toast.error(e.message);
    setName(s.name);
  };
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Change the icon and colour of ${s.name}`}
          aria-expanded={colors}
          onClick={() => setColors(!colors)}
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-s2 outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <StatusGlyph
            icon={s.icon}
            group={s.group}
            color={s.color}
            size={20}
          />
        </button>
        <TextInput
          aria-label={`Name of ${s.name}`}
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          onBlur={() =>
            name.trim() && name.trim() !== s.name
              ? update.mutate({ id: s.id, name: name.trim() }, { onError: fail })
              : setName(s.name)
          }
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="h-9 flex-1"
        />
        <span className="w-14 text-right text-xs text-t3">{count} tasks</span>
        <Select
          label={`Group of ${s.name}`}
          variant="ghost"
          value={s.group}
          onChange={(group) =>
            update.mutate({ id: s.id, group: group as StatusGroup }, { onError: fail })
          }
          options={GROUPS.map((g) => ({ value: g.value, label: g.label }))}
        />
        <button
          type="button"
          aria-label={`Delete ${s.name}`}
          onClick={onRemove}
          className="grid size-8 place-items-center rounded-full text-t3 outline-none hover:bg-s2 hover:text-red focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <Icon
            name="trash"
            size={15}
          />
        </button>
      </div>
      {colors && (
        <>
          <IconChoices
            value={s.icon}
            color={s.color}
            group={s.group}
            onPick={(icon) => update.mutate({ id: s.id, icon }, { onError: fail })}
          />
          <ColorChoices
            value={s.color}
            onPick={(color) => update.mutate({ id: s.id, color }, { onError: fail })}
          />
        </>
      )}
    </li>
  );
}

function AddRow({ projectId, group }: { projectId: string; group: StatusGroup }) {
  const { create } = useStatusActions();
  const [name, setName] = useState("");
  const [color, setColor] = useState(STATUS_COLORS[9]!);
  const [icon, setIcon] = useState("");
  const [picking, setPicking] = useState(false);
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        create.mutate(
          { projectId, name: name.trim(), color, group, icon },
          {
            onSuccess: () => {
              setName("");
              setIcon("");
            },
            onError: (er) => toast.error(er.message),
          },
        );
      }}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Pick an icon and colour for the new status"
          onClick={() => setPicking(!picking)}
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-s2 outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <StatusGlyph
            icon={icon}
            group={group}
            color={color}
            size={20}
          />
        </button>
        <TextInput
          aria-label={`New status in ${group}`}
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add a status"
          className="h-9 flex-1"
        />
        <Button
          type="submit"
          size="sm"
          icon="plus"
          disabled={!name.trim() || create.isPending}
        >
          Add
        </Button>
      </div>
      {picking && (
        <>
          <IconChoices
            value={icon}
            color={color}
            group={group}
            onPick={setIcon}
          />
          <ColorChoices
            value={color}
            onPick={setColor}
          />
        </>
      )}
    </form>
  );
}

/** Edit a project's statuses the way ClickUp does: four groups, any names, any colours. */
export function StatusManager({
  open,
  onOpenChange,
  projectId,
  statuses,
  counts,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  projectId: string;
  statuses: TaskStatusDef[];
  counts: Record<string, number>;
}) {
  const { remove } = useStatusActions();
  const [removing, setRemoving] = useState<TaskStatusDef | null>(null);
  const [moveTo, setMoveTo] = useState("");
  const used = removing ? (counts[removing.key] ?? 0) : 0;
  const others = statuses.filter((s) => s.id !== removing?.id);
  return (
    <>
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        title="Statuses"
        footer={
          <Button
            variant="primary"
            onClick={() => onOpenChange(false)}
          >
            Done
          </Button>
        }
      >
        <p className="text-[13px] text-t2">
          Each project has its own statuses. Name them as you like and keep them in the group that
          says what they mean. Done and Complete both count as finished work.
        </p>
        {GROUPS.map((g) => (
          <section
            key={g.value}
            aria-label={g.label}
            className="flex flex-col gap-2"
          >
            <div>
              <h3 className="text-[13px] font-semibold">{g.label}</h3>
              <p className="text-xs text-t3">{g.hint}</p>
            </div>
            <ul className="flex flex-col gap-1.5">
              {statuses
                .filter((s) => s.group === g.value)
                .map((s) => (
                  <Row
                    key={s.id}
                    s={s}
                    count={counts[s.key] ?? 0}
                    onRemove={() => {
                      setMoveTo("");
                      setRemoving(s);
                    }}
                  />
                ))}
            </ul>
            <AddRow
              projectId={projectId}
              group={g.value}
            />
          </section>
        ))}
      </Modal>
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete ${removing?.name ?? "status"}?`}
        confirmLabel="Delete status"
        danger
        pending={remove.isPending}
        onConfirm={() =>
          removing &&
          remove.mutate(
            { id: removing.id, moveTo: used ? moveTo : undefined },
            {
              onSuccess: () => {
                toast.success("Status deleted.");
                setRemoving(null);
              },
              onError: (e) => toast.error(e.message),
            },
          )
        }
      >
        {used > 0 ? (
          <div className="flex flex-col gap-2.5 text-[13px] text-t2">
            <span>
              {used} {used === 1 ? "task uses" : "tasks use"} this status. Move them to:
            </span>
            <Select
              label="Move tasks to"
              variant="field"
              value={moveTo}
              onChange={setMoveTo}
              options={[
                { value: "", label: "Choose a status" },
                ...others.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          </div>
        ) : (
          "No task uses this status."
        )}
      </ConfirmDialog>
    </>
  );
}
