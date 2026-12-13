"use client";

import * as RadixPopover from "@radix-ui/react-popover";
import { useState, type ReactNode } from "react";

type Props = {
  /** The element that opens the popover. Rendered as-is, so pass a button. */
  trigger: ReactNode;
  /** Content, or a render function that receives `close`. */
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "start" | "center" | "end";
  width?: number | string;
  onOpenChange?: (open: boolean) => void;
};

/** Glass popover (same surface as DropdownMenu) for pickers and small forms. */
export function Popover({ trigger, children, align = "start", width, onOpenChange }: Props) {
  const [open, setOpen] = useState(false);
  const change = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  return (
    <RadixPopover.Root
      open={open}
      onOpenChange={change}
    >
      <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          align={align}
          sideOffset={6}
          collisionPadding={8}
          // React events bubble through portals, so keep them away from a draggable row below.
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="dd z-[170] max-h-[min(70vh,540px)] overflow-y-auto !bg-s1/85 backdrop-blur-xl"
          style={{ width }}
        >
          {typeof children === "function" ? children(() => change(false)) : children}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}
