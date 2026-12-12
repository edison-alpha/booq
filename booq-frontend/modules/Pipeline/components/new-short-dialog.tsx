"use client";

import { useForm } from "@tanstack/react-form";
import { toast } from "sonner";
import { useCreateShort } from "@/lib/api/hooks";
import { PLATFORMS, SHORT_LENGTHS, type ShortLength, type Stage } from "@/lib/api/types";
import { lengthLabel } from "@/modules/Script/utils/helpers";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { Modal } from "@/components/modal/modal";
import { Segmented } from "@/components/tabs/segmented";
import { Logo } from "@/components/icon/logo";
import { Checkbox } from "@/components/checkbox/checkbox";
import { schema } from "@/modules/Pipeline/utils/constant";
import { FieldError } from "@/modules/Pipeline/components/field-error";

export function NewShortDialog({ stage, onClose }: { stage: Stage | null; onClose: () => void }) {
  const create = useCreateShort();

  const form = useForm({
    defaultValues: {
      title: "",
      platforms: [] as (typeof PLATFORMS)[number][],
      lengthSec: 45 as ShortLength,
      generateScript: false,
    },
    validators: { onSubmit: schema },
    onSubmit: async ({ value, formApi }) => {
      try {
        await create.mutateAsync({
          ...value,
          stage: value.generateScript ? "Scripting" : (stage ?? "Ideas"),
        });
        toast.success("Short created.");
        formApi.reset();
        onClose();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not create the short.");
      }
    },
  });

  return (
    <Modal
      open={stage !== null}
      onOpenChange={(o) => !o && onClose()}
      title="Short baru"
      footer={
        <>
          <Button
            variant="quiet"
            type="button"
            onClick={onClose}
          >
            Cancel
          </Button>
          <form.Subscribe selector={(s) => s.isSubmitting}>
            {(busy) => (
              <Button
                variant="primary"
                type="submit"
                form="new-short"
                disabled={busy}
              >
                {busy ? "Creating..." : "Create short"}
              </Button>
            )}
          </form.Subscribe>
        </>
      }
    >
      <form
        id="new-short"
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="title">
          {(f) => (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="ns-title"
                className="text-[13px] text-t2"
              >
                Title or idea
              </label>
              <input
                id="ns-title"
                autoFocus
                value={f.state.value}
                onChange={(e) => f.handleChange(e.target.value)}
                onBlur={f.handleBlur}
                className="h-11 rounded-xl border border-transparent bg-s2 px-3.5 outline-none focus:border-blue2"
              />
              <FieldError errors={f.state.meta.errors} />
            </div>
          )}
        </form.Field>

        <form.Field name="platforms">
          {(f) => (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-[13px] text-t2">Platform</legend>
              <div className="flex flex-wrap gap-2">
                {PLATFORMS.map((p) => {
                  const on = f.state.value.includes(p);
                  return (
                    <button
                      type="button"
                      key={p}
                      aria-pressed={on}
                      onClick={() =>
                        f.handleChange(
                          on ? f.state.value.filter((x) => x !== p) : [...f.state.value, p],
                        )
                      }
                      className={cn(
                        "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium transition",
                        on ? "bg-blue text-white" : "bg-s2 text-t1 hover:bg-s3",
                      )}
                    >
                      <Logo
                        name={p}
                        size={16}
                      />
                      {p}
                    </button>
                  );
                })}
              </div>
              <FieldError errors={f.state.meta.errors} />
            </fieldset>
          )}
        </form.Field>

        <form.Field name="lengthSec">
          {(f) => (
            <div className="flex flex-col gap-2">
              <span className="text-[13px] text-t2">Length</span>
              <Segmented
                label="Video length"
                value={String(f.state.value)}
                onChange={(v) => f.handleChange(Number(v) as ShortLength)}
                options={SHORT_LENGTHS.map((l) => ({ value: String(l), label: lengthLabel(l) }))}
              />
            </div>
          )}
        </form.Field>

        <form.Field name="generateScript">
          {(f) => (
            <label className="flex items-center gap-2.5 text-[13px]">
              <Checkbox
                label="Ask AI to write the script"
                checked={f.state.value}
                onChange={(on) => f.handleChange(on)}
              />
              Ask AI to write the script after the short is created
            </label>
          )}
        </form.Field>
      </form>
    </Modal>
  );
}
