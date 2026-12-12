"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode } from "react";
import { IconButton } from "@/components/button/button";

export function Modal({
  open,
  onOpenChange,
  title,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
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
                className="fixed inset-0 z-[150] bg-black/55"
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
                className="fixed left-1/2 top-1/2 z-[160] flex max-h-[calc(100vh-40px)] w-[min(560px,calc(100vw-24px))] flex-col rounded-3xl bg-s1 shadow-pop outline-none max-sm:top-auto max-sm:bottom-0 max-sm:w-screen max-sm:rounded-b-none"
                initial={{ opacity: 0, x: "-50%", y: "-47%", scale: 0.97 }}
                animate={{ opacity: 1, x: "-50%", y: "-50%", scale: 1 }}
                exit={{ opacity: 0, x: "-50%", y: "-47%", scale: 0.97 }}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              >
                <div className="flex items-center gap-2 px-5 pb-2 pt-[18px]">
                  <Dialog.Title className="flex-1 text-lg font-bold">{title}</Dialog.Title>
                  <Dialog.Close asChild>
                    <IconButton
                      icon="close"
                      label="Close"
                      tone="plain"
                      small
                    />
                  </Dialog.Close>
                </div>
                <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pb-4 pt-1">
                  {children}
                </div>
                {footer && (
                  <div className="flex justify-end gap-2 px-5 pb-[18px] pt-3">{footer}</div>
                )}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
