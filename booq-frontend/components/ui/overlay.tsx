"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Switch from "@radix-ui/react-switch";
import * as Tooltip from "@radix-ui/react-tooltip";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./button";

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
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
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
            <Dialog.Content asChild aria-describedby={undefined}>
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
                    <IconButton icon="close" label="Close" tone="plain" small />
                  </Dialog.Close>
                </div>
                <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pb-4 pt-1">{children}</div>
                {footer && <div className="flex justify-end gap-2 px-5 pb-[18px] pt-3">{footer}</div>}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Switch.Root
      checked={checked}
      onCheckedChange={onChange}
      aria-label={label}
      className="relative h-6 w-10 shrink-0 rounded-full bg-s4 transition-colors data-[state=checked]:bg-blue"
    >
      <Switch.Thumb className="block size-[18px] translate-x-[3px] rounded-full bg-white transition-transform data-[state=checked]:translate-x-[19px]" />
    </Switch.Root>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const group = useId();
  return (
    <LayoutGroup id={group}>
      <div role="tablist" aria-label={label} className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-s2 p-[3px]">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              role="tab"
              aria-selected={on}
              onClick={() => onChange(o.value)}
              className={cn(
                "relative inline-flex h-[30px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors",
                on ? "text-t1" : "text-t2 hover:text-t1",
              )}
            >
              {on && <motion.span layoutId="seg" className="absolute inset-0 rounded-full bg-s4" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <span className="relative inline-flex items-center gap-1.5">{o.label}</span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

export function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip.Provider delayDuration={250}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content sideOffset={6} className="z-[200] rounded-lg bg-s4 px-2.5 py-1.5 text-xs text-t1 shadow-pop">
            {label}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
