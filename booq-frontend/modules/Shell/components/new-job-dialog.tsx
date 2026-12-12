"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useCreateJobSimple, useShorts } from "@/lib/api/hooks";
import { JOB_TYPES, type JobType } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Modal } from "@/components/modal/modal";
import { JOB_TYPE } from "@/lib/job-meta";
import { Select } from "@/components/select/select";

export function NewJobDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const shorts = useShorts();
  const create = useCreateJobSimple();
  const [type, setType] = useState<JobType>("create_video");
  const [shortId, setShortId] = useState("");
  const options = (shorts.data?.data ?? []).filter((s) => s.stage !== "Published");
  const field =
    "h-10 rounded-xl border border-transparent bg-s2 px-3 text-sm outline-none focus:border-blue2";
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="New job"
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
            disabled={!shortId || create.isPending}
            onClick={() =>
              create.mutate(
                { type, shortId },
                {
                  onSuccess: (j) => {
                    toast.success(`${j.displayId} queued.`);
                    onClose();
                    router.push(`/jobs/${j.id}`);
                  },
                  onError: (e) => toast.error(e.message),
                },
              )
            }
          >
            {create.isPending ? "Creating..." : "Create job"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5 text-[13px] text-t2">
          Job type
          <Select
            variant="field"
            label="Job type"
            value={type}
            onChange={setType}
            options={JOB_TYPES.filter((t) =>
              [
                "create_video",
                "re_render",
                "voice_over",
                "captions",
                "thumbnail",
                "publish",
              ].includes(t),
            ).map((t) => ({ value: t, label: JOB_TYPE[t] }))}
          />
        </div>
        <div className="flex flex-col gap-1.5 text-[13px] text-t2">
          Short
          <Select
            variant="field"
            label="Short"
            placeholder="Choose a short"
            value={shortId}
            onChange={setShortId}
            options={options.map((s) => ({ value: s.id, label: `${s.displayId} · ${s.title}` }))}
          />
        </div>
      </div>
    </Modal>
  );
}
