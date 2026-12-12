"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";
import { Icon } from "@/components/icon/icon";
import { cn } from "@/lib/cn";
import type { IconName } from "@/lib/icons";

export type MenuAction = {
  label: ReactNode;
  onSelect?: () => void;
  icon?: IconName;
  /** Replaces the icon, for example a coloured dot or a workspace tile. */
  leading?: ReactNode;
  /** Shown at the end of the row, for example a check mark. */
  trailing?: ReactNode;
  tone?: "danger";
  /** Skip this row. Lets a list be written as a plain array with conditions inline. */
  hidden?: boolean;
  /** Nested menu. `onSelect` is ignored when set. */
  children?: MenuItem[];
};

export type MenuItem = MenuAction | "separator";

type Props = {
  /** The element that opens the menu. It is rendered as-is, so pass a button. */
  trigger: ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
  /** Header line above the items, such as the signed-in email. */
  header?: ReactNode;
};

function Row({ item }: { item: MenuAction }) {
  return (
    <>
      {item.leading ??
        (item.icon && (
          <Icon
            name={item.icon}
            size={16}
          />
        ))}
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.trailing}
    </>
  );
}

function Items({ items }: { items: MenuItem[] }) {
  return items.map((item, i) => {
    if (item === "separator") {
      return (
        <Dropdown.Separator
          key={`sep-${i}`}
          className="my-1 h-px bg-line"
        />
      );
    }
    if (item.hidden) return null;
    const className = cn("mi", item.tone === "danger" && "text-red");
    if (item.children) {
      return (
        <Dropdown.Sub key={i}>
          <Dropdown.SubTrigger className={className}>
            <Row item={item} />
            <Icon
              name="chevronRight"
              size={14}
              className="ml-auto"
            />
          </Dropdown.SubTrigger>
          <Dropdown.Portal>
            <Dropdown.SubContent className="dd z-[190]">
              <Items items={item.children} />
            </Dropdown.SubContent>
          </Dropdown.Portal>
        </Dropdown.Sub>
      );
    }
    return (
      <Dropdown.Item
        key={i}
        className={className}
        onSelect={item.onSelect}
      >
        <Row item={item} />
      </Dropdown.Item>
    );
  });
}

/** Menu opened from a button. Items are data, so each caller only lists labels and actions. */
export function DropdownMenu({ trigger, items, align = "end", header }: Props) {
  return (
    <Dropdown.Root>
      <Dropdown.Trigger asChild>{trigger}</Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          align={align}
          sideOffset={6}
          className="dd z-[170]"
        >
          {header && <div className="px-2.5 py-2 text-xs text-t3">{header}</div>}
          <Items items={items} />
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
