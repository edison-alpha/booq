"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/button/button";
import { Modal } from "@/components/modal/modal";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  /** Red confirm button for destructive actions. */
  danger?: boolean;
  pending?: boolean;
};

/** Cancel / confirm dialog with a short explanation as its body. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  children,
  confirmLabel,
  onConfirm,
  danger,
  pending,
}: Props) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      footer={
        <>
          <Button
            variant="quiet"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            disabled={pending}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-[13px] text-t2">{children}</p>
    </Modal>
  );
}
