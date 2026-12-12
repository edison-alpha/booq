"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useProjectActions } from "@/lib/api/projects";
import type { Project } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { Field } from "@/components/label/field";
import { TextArea, TextInput } from "@/components/input/text-input";
import { Modal } from "@/components/modal/modal";
import { PROJECT_COLORS } from "@/modules/Projects/utils/meta";

/** Creates a project, or edits one when `project` is given. */
export function ProjectModal({
  open,
  onOpenChange,
  project,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  project?: Project;
  onSaved?: (p: Project) => void;
}) {
  const { create, update } = useProjectActions();
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [color, setColor] = useState(project?.color ?? PROJECT_COLORS[0]!);
  const busy = create.isPending || update.isPending;

  const save = () => {
    const v = { name: name.trim(), description: description.trim(), color };
    const done = (p: Project) => {
      toast.success(project ? "Project saved." : `${p.name} created.`);
      onSaved?.(p);
      onOpenChange(false);
      if (!project) {
        setName("");
        setDescription("");
      }
    };
    const fail = (e: Error) => toast.error(e.message);
    if (project) update.mutate({ id: project.id, ...v }, { onSuccess: done, onError: fail });
    else create.mutate(v, { onSuccess: done, onError: fail });
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={project ? "Edit project" : "New project"}
      footer={
        <>
          <Button onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="primary"
            disabled={busy || !name.trim()}
            onClick={save}
          >
            {busy ? "Saving…" : project ? "Save" : "Create project"}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && !busy) save();
        }}
      >
        <Field
          label="Name"
          htmlFor="project-name"
        >
          <TextInput
            id="project-name"
            autoFocus
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
            placeholder="For example: December launch"
          />
        </Field>
        <Field
          label="What is it for?"
          htmlFor="project-desc"
        >
          <TextArea
            id="project-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Goal, owner, deadline. Shown on the project page."
          />
        </Field>
        <Field label="Colour">
          <div
            role="radiogroup"
            aria-label="Colour"
            className="flex gap-2"
          >
            {PROJECT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                style={{ background: c }}
                className={cn(
                  "size-7 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue2",
                  color === c && "ring-2 ring-t1 ring-offset-2 ring-offset-s1",
                )}
              />
            ))}
          </div>
        </Field>
      </form>
    </Modal>
  );
}
