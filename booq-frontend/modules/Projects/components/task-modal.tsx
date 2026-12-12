"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTaskActions } from "@/lib/api/projects";
import { useMembers } from "@/lib/api/resources";
import type { TaskPriority, TaskStatusDef } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Field } from "@/components/label/field";
import { TextArea, TextInput } from "@/components/input/text-input";
import { Modal } from "@/components/modal/modal";
import { Select } from "@/components/select/select";
import { PRIORITY } from "@/modules/Projects/utils/meta";

/** Fields for one task: used to create a task in a project. */
export function TaskModal({
  open,
  onOpenChange,
  projectId,
  statuses,
  status: initialStatus,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  projectId: string;
  statuses: TaskStatusDef[];
  status?: string;
  onCreated?: (id: string) => void;
}) {
  const { create } = useTaskActions();
  const members = useMembers();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState(
    initialStatus ?? (statuses.find((x) => x.group === "active") ?? statuses[0])?.key ?? "",
  );
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState("");

  const save = () =>
    create.mutate(
      {
        projectId,
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        assigneeId: assigneeId || null,
        dueDate: dueDate || null,
      },
      {
        onSuccess: (t) => {
          toast.success(`${t.displayId} created.`);
          setTitle("");
          setDescription("");
          setDueDate("");
          onOpenChange(false);
          onCreated?.(t.id);
        },
        onError: (e) => toast.error(e.message),
      },
    );

  const people = [
    { value: "", label: "Unassigned" },
    ...(members.data?.data ?? []).map((m) => ({ value: m.id, label: m.name })),
  ];

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="New task"
      footer={
        <>
          <Button onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="primary"
            disabled={create.isPending || !title.trim()}
            onClick={save}
          >
            {create.isPending ? "Creating…" : "Create task"}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim() && !create.isPending) save();
        }}
      >
        <Field
          label="Title"
          htmlFor="task-title"
        >
          <TextInput
            id="task-title"
            autoFocus
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="For example: Cut the 30 second teaser"
          />
        </Field>
        <Field
          label="Details"
          htmlFor="task-desc"
        >
          <TextArea
            id="task-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What done looks like, links, constraints."
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status">
            <Select
              label="Status"
              variant="field"
              value={status}
              onChange={setStatus}
              options={statuses.map((s) => ({ value: s.key, label: s.name }))}
            />
          </Field>
          <Field label="Priority">
            <Select
              label="Priority"
              variant="field"
              value={priority}
              onChange={setPriority}
              options={PRIORITY.map((p) => ({ value: p.value, label: p.label }))}
            />
          </Field>
          <Field label="Assignee">
            <Select
              label="Assignee"
              variant="field"
              value={assigneeId}
              onChange={setAssigneeId}
              options={people}
            />
          </Field>
          <Field
            label="Due date"
            htmlFor="task-due"
          >
            <TextInput
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
