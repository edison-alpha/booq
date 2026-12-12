"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { ENTITY_ICONS, EntityTile } from "@/components/icon/entity-icon";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";
import { Modal } from "@/components/modal/modal";
import { PROJECT_COLORS } from "@/modules/Projects/utils/meta";

/** A name, and optionally a colour and an icon. Creates or edits spaces, folders, lists and docs. */
export function NameDialog({
  title,
  label,
  initial = "",
  initialColor,
  initialIcon,
  submitLabel,
  pending,
  onSubmit,
  onClose,
}: {
  title: string;
  label: string;
  initial?: string;
  /** Offer a colour and an icon, starting from these. */
  initialColor?: string;
  initialIcon?: string;
  submitLabel: string;
  pending?: boolean;
  onSubmit: (v: { name: string; color: string; icon: string }) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial);
  const [color, setColor] = useState(initialColor ?? PROJECT_COLORS[0]!);
  const [icon, setIcon] = useState(initialIcon ?? "");
  const ok = name.trim().length > 0 && !pending;
  const send = () => ok && onSubmit({ name: name.trim(), color, icon });
  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title={title}
      footer={
        <>
          <Button
            variant="quiet"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!ok}
            onClick={send}
          >
            {pending ? "Saving…" : submitLabel}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <div className="flex items-end gap-3">
          {initialColor && (
            <EntityTile
              name={name || "?"}
              icon={icon}
              color={color}
              size={40}
              rounded="rounded-xl"
            />
          )}
          <div className="min-w-0 flex-1">
            <Field
              label={label}
              htmlFor="name-dialog"
            >
              <TextInput
                id="name-dialog"
                autoFocus
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
          </div>
        </div>
        {initialColor && (
          <>
            <Field label="Colour">
              <div className="flex flex-wrap gap-2">
                {PROJECT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Colour ${c}`}
                    aria-pressed={color === c}
                    onClick={() => setColor(c)}
                    className={cn(
                      "size-7 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue2",
                      color === c && "ring-2 ring-white",
                    )}
                    style={{ background: c }}
                  />
                ))}
              </div>
            </Field>
            <Field label="Icon">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-label="First letter of the name"
                  aria-pressed={icon === ""}
                  onClick={() => setIcon("")}
                  className={cn(
                    "grid size-9 place-items-center rounded-xl bg-s2 text-[13px] font-bold outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2",
                    icon === "" && "ring-2 ring-white",
                  )}
                >
                  Aa
                </button>
                {ENTITY_ICONS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Icon ${n}`}
                    aria-pressed={icon === n}
                    onClick={() => setIcon(n)}
                    className={cn(
                      "grid size-9 place-items-center rounded-xl bg-s2 outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2",
                      icon === n && "ring-2 ring-white",
                    )}
                  >
                    <Icon
                      name={n}
                      size={17}
                    />
                  </button>
                ))}
              </div>
            </Field>
          </>
        )}
        <button
          type="submit"
          className="sr-only"
        >
          {submitLabel}
        </button>
      </form>
    </Modal>
  );
}
