"use client";

import { useForm } from "@tanstack/react-form";
import { toast } from "sonner";
import { useCreateRevision } from "@/lib/api/hooks";
import { REVISION_SCOPES, type RevisionScope } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { Modal } from "@/components/modal/modal";
import { schema } from "@/modules/Jobs/utils/constant";

export function RevisionDialog({
  jobId,
  open,
  onClose,
  initialScope = "hook",
}: {
  jobId: string;
  open: boolean;
  onClose: () => void;
  initialScope?: RevisionScope;
}) {
  const create = useCreateRevision(jobId);
  const form = useForm({
    defaultValues: { scope: initialScope, instruction: "" },
    validators: { onSubmit: schema },
    onSubmit: async ({ value, formApi }) => {
      try {
        await create.mutateAsync(value);
        toast.success("Revision requested. Only the affected parts are redone.");
        formApi.reset();
        onClose();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not send the revision.");
      }
    },
  });

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Minta revisi"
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
                form="revision"
                disabled={busy}
                icon="undo"
              >
                {busy ? "Sending..." : "Send revision"}
              </Button>
            )}
          </form.Subscribe>
        </>
      }
    >
      <form
        id="revision"
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="scope">
          {(f) => (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-[13px] text-t2">What to change</legend>
              <div className="grid grid-cols-2 gap-2">
                {REVISION_SCOPES.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    aria-pressed={f.state.value === s.id}
                    onClick={() => f.handleChange(s.id)}
                    className={cn(
                      "flex flex-col items-start rounded-xl px-3 py-2 text-left transition",
                      f.state.value === s.id ? "bg-blue text-white" : "bg-s2 hover:bg-s3",
                    )}
                  >
                    <b className="text-[13px]">{s.label}</b>
                    <span
                      className={cn(
                        "text-xs",
                        f.state.value === s.id ? "text-white/80" : "text-t3",
                      )}
                    >
                      {s.cost}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </form.Field>
        <form.Field name="instruction">
          {(f) => (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="rev-instruction"
                className="text-[13px] text-t2"
              >
                Instruksi
              </label>
              <textarea
                id="rev-instruction"
                rows={4}
                value={f.state.value}
                onChange={(e) => f.handleChange(e.target.value)}
                placeholder="Example: slow shot 12 to 1.2 seconds and add a close-up."
                className="resize-none rounded-xl border border-transparent bg-s2 p-3.5 outline-none focus:border-blue2"
              />
              {f.state.meta.errors[0] && (
                <span
                  role="alert"
                  className="text-[13px] text-red"
                >
                  {(f.state.meta.errors[0] as { message?: string }).message}
                </span>
              )}
            </div>
          )}
        </form.Field>
      </form>
    </Modal>
  );
}
