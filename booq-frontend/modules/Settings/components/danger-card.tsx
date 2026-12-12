"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useDeleteWorkspace, useWorkspaces } from "@/lib/api/resources";
import type { Workspace } from "@/lib/api/types";
import { useUi } from "@/lib/stores/ui-store";
import { Button } from "@/components/button/button";
import { Modal } from "@/components/modal/modal";
import { Card } from "@/components/card/card";
import { SectionHead } from "@/components/layout/section-head";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";

export function DangerCard({ w }: { w: Workspace }) {
  const del = useDeleteWorkspace();
  const all = useWorkspaces();
  const setWorkspace = useUi((u) => u.setWorkspace);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const others = (all.data?.data ?? []).filter((x) => x.id !== w.id);
  return (
    <Card className="border border-red/40">
      <SectionHead
        title="Delete workspace"
        subtitle={`This removes every short, post and file in ${w.name}.`}
      />
      <div>
        <Button
          variant="danger"
          icon="trash"
          disabled={others.length === 0}
          onClick={() => setOpen(true)}
        >
          Delete {w.name}
        </Button>
      </div>
      {others.length === 0 && (
        <span className="text-xs text-t3">
          You need at least one other workspace before you can delete this one.
        </span>
      )}
      <Modal
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setTyped("");
        }}
        title={`Delete ${w.name}?`}
        footer={
          <>
            <Button
              variant="quiet"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={typed !== w.name || del.isPending}
              onClick={() =>
                del.mutate(w.id, {
                  onSuccess: () => {
                    setWorkspace(others[0]?.name ?? "");
                    toast.success("Workspace deleted.");
                    setOpen(false);
                  },
                  onError: (e) => toast.error(e.message),
                })
              }
            >
              Delete workspace
            </Button>
          </>
        }
      >
        <Field
          label={`Type ${w.name} to confirm`}
          htmlFor="del-confirm"
        >
          <TextInput
            id="del-confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
          />
        </Field>
      </Modal>
    </Card>
  );
}
