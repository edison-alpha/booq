"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useInvite, useWorkspaces } from "@/lib/api/resources";
import { ROLES, type Role } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Modal } from "@/components/modal/modal";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";

import { FieldSelect } from "@/modules/Shell/shared/field-select";

export function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const invite = useInvite();
  const ws = useWorkspaces().data?.data ?? [];
  const [emails, setEmails] = useState("");
  const [role, setRole] = useState<Role>("Editor");
  const [err, setErr] = useState("");
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const list = emails.split(/[,\s]+/).filter(Boolean);
    if (!list.length) return setErr("Enter at least one email.");
    const bad = list.find((x) => !/^\S+@\S+\.\S+$/.test(x));
    if (bad) return setErr(`${bad} is not a valid email.`);
    try {
      for (const email of list) await invite.mutateAsync({ email, role });
      toast.success(
        `${list.length} invite${list.length > 1 ? "s" : ""} saved. They can sign in with that Google account.`,
      );
      setEmails("");
      onClose();
    } catch (x) {
      setErr((x as Error).message);
    }
  };
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Invite people"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            icon="send"
            onClick={() => void submit()}
            disabled={invite.isPending}
          >
            Send invite
          </Button>
        </>
      }
    >
      <form
        onSubmit={submit}
        className="flex flex-col gap-3.5"
      >
        <Field
          label="Emails"
          htmlFor="inv-emails"
          error={err}
        >
          <TextInput
            id="inv-emails"
            value={emails}
            onChange={(e) => {
              setEmails(e.target.value);
              setErr("");
            }}
            placeholder="name@company.com, another@company.com"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Role"
            htmlFor="inv-role"
          >
            <FieldSelect
              id="inv-role"
              value={role}
              onChange={(v) => setRole(v as Role)}
              options={ROLES.filter((r) => r !== "Owner")}
            />
          </Field>
          <Field
            label="Workspace"
            htmlFor="inv-ws"
          >
            <FieldSelect
              id="inv-ws"
              value={ws[0]?.name ?? ""}
              onChange={() => {}}
              options={ws.map((w) => w.name)}
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
