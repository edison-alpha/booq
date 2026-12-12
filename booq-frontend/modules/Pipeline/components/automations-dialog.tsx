"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/button/button";
import { Modal } from "@/components/modal/modal";
import { Toggle } from "@/components/toggle/toggle";
import { RULES } from "@/modules/Pipeline/utils/constant";

export function AutomationsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [on, setOn] = useState<Record<string, boolean>>({
    ready: true,
    caption: true,
    approval: true,
    digest: false,
  });
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Automations"
      footer={
        <Button
          variant="primary"
          onClick={() => {
            toast.success("Automations saved.");
            onClose();
          }}
        >
          Save
        </Button>
      }
    >
      <ul className="flex flex-col gap-3">
        {RULES.map((r) => (
          <li
            key={r.id}
            className="flex items-center gap-3 rounded-xl bg-s2 p-3"
          >
            <div className="flex flex-1 flex-col">
              <b className="text-[13px]">{r.title}</b>
              <span className="text-xs text-t3">{r.detail}</span>
            </div>
            <Toggle
              label={r.title}
              checked={on[r.id]}
              onChange={(v) => setOn((s) => ({ ...s, [r.id]: v }))}
            />
          </li>
        ))}
      </ul>
    </Modal>
  );
}
