"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import { IconButton } from "@/components/button/button";

/** A near full-screen dialog: a header row with the title and actions, then a body that fills the rest. */
export function FullModal({
  open,
  onOpenChange,
  title,
  actions,
  children,
  z = 160,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  z?: number;
}) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={onOpenChange}
    >
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                className="fixed inset-0 bg-black/60"
                style={{ zIndex: z - 10 }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            </Dialog.Overlay>
            <Dialog.Content
              asChild
              aria-describedby={undefined}
            >
              <motion.div
                className="fixed inset-3 flex flex-col overflow-hidden rounded-3xl bg-s1/95 shadow-pop outline-none backdrop-blur-2xl sm:inset-4"
                style={{ zIndex: z }}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ type: "spring", stiffness: 420, damping: 36 }}
              >
                <div className="flex items-center gap-2 border-b border-white/5 px-4 py-2.5 sm:px-5">
                  <Dialog.Title asChild>
                    <div className="flex min-w-0 flex-1 items-center gap-2 text-[15px] font-semibold">
                      {title}
                    </div>
                  </Dialog.Title>
                  {actions}
                  <Dialog.Close asChild>
                    <IconButton
                      icon="close"
                      label="Close"
                      tone="plain"
                      small
                    />
                  </Dialog.Close>
                </div>
                <div className="flex min-h-0 flex-1">{children}</div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
