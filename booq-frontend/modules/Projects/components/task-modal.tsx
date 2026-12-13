"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTaskActions } from "@/lib/api/projects";
import { useMembers } from "@/lib/api/resources";
import type { TaskPriority, TaskPublication, TaskStatusDef } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Field } from "@/components/label/field";
import { TextArea, TextInput } from "@/components/input/text-input";
import { Modal } from "@/components/modal/modal";
import { PlatformPicker, TagsPicker, TopicPicker } from "@/modules/Projects/components/task-meta";
import {
  AssigneePicker,
  DuePicker,
  PriorityPicker,
  StatusPicker,
  type Patch,
} from "@/modules/Projects/components/task-pickers";

/** The pickers sit in a field-shaped box so they read as inputs inside a form. */
function Box({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-11 items-center rounded-2xl bg-s2 px-1.5">{children}</div>;
}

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
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [topic, setTopic] = useState("");
  const [labels, setLabels] = useState<string[]>([]);
  const [publications, setPublications] = useState<TaskPublication[]>([]);

  const current = statuses.find((s) => s.key === status) ?? statuses[0];
  const people = assigneeIds.flatMap((id) => {
    const m = members.data?.data.find((x) => x.id === id);
    return m ? [{ id: m.id, name: m.name }] : [];
  });

  /** One handler for every picker: each one reports the field it changed. */
  const change = (p: Patch) => {
    if (p.status !== undefined) setStatus(p.status);
    if (p.priority !== undefined) setPriority(p.priority);
    if (p.assigneeIds !== undefined) setAssigneeIds(p.assigneeIds);
    if (p.dueDate !== undefined) setDueDate(p.dueDate);
    if (p.topic !== undefined) setTopic(p.topic);
    if (p.labels !== undefined) setLabels(p.labels);
    if (p.publications !== undefined) setPublications(p.publications);
  };

  const save = () =>
    create.mutate(
      {
        projectId,
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        assigneeIds,
        dueDate,
        topic,
        labels,
        publications,
      },
      {
        onSuccess: (t) => {
          toast.success(`${t.displayId} created.`);
          setTitle("");
          setDescription("");
          setDueDate(null);
          setTopic("");
          setLabels([]);
          setPublications([]);
          setAssigneeIds([]);
          onOpenChange(false);
          onCreated?.(t.id);
        },
        onError: (e) => toast.error(e.message),
      },
    );

  const draft = { id: "draft", projectId };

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
            <Box>
              {current && (
                <StatusPicker
                  task={{
                    ...draft,
                    status: current.key,
                    statusName: current.name,
                    statusColor: current.color,
                    statusIcon: current.icon,
                    statusGroup: current.group,
                  }}
                  statuses={statuses}
                  onChange={change}
                />
              )}
            </Box>
          </Field>
          <Field label="Priority">
            <Box>
              <PriorityPicker
                task={{ ...draft, priority }}
                onChange={change}
                label
              />
            </Box>
          </Field>
          <Field label="Assignee">
            <Box>
              <AssigneePicker
                task={{ ...draft, assignees: people }}
                onChange={change}
              />
            </Box>
          </Field>
          <Field label="Due date">
            <Box>
              <DuePicker
                task={{ ...draft, dueDate, statusGroup: current?.group ?? "active" }}
                onChange={change}
              />
            </Box>
          </Field>
          <Field label="Topic">
            <Box>
              <TopicPicker
                task={{ ...draft, topic }}
                onChange={change}
              />
            </Box>
          </Field>
          <Field label="Published on">
            <Box>
              <PlatformPicker
                task={{ ...draft, publications }}
                onChange={change}
              />
            </Box>
          </Field>
        </div>
        <Field label="Tags">
          <Box>
            <TagsPicker
              task={{ ...draft, labels }}
              onChange={change}
            />
          </Box>
        </Field>
      </form>
    </Modal>
  );
}
