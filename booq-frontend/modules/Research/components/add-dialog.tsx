"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useAddChannel } from "@/lib/api/resources";
import { PLATFORMS, type Platform } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Modal } from "@/components/modal/modal";
import { TextInput } from "@/components/input/text-input";
import { ChipButton } from "@/components/button/chip-button";

export function AddDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const add = useAddChannel();
  const [handle, setHandle] = useState("");
  const [platform, setPlatform] = useState<Platform>("TikTok");
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Add channel"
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
            disabled={!handle.trim() || add.isPending}
            onClick={() =>
              add.mutate(
                { handle, platform },
                {
                  onSuccess: () => {
                    toast.success("Channel added to the research queue.");
                    setHandle("");
                    onClose();
                  },
                  onError: (e) => toast.error(e.message),
                },
              )
            }
          >
            Add
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div
          className="flex flex-wrap gap-2"
          role="radiogroup"
          aria-label="Platform"
        >
          {PLATFORMS.map((p) => (
            <ChipButton
              key={p}
              role="radio"
              aria-pressed={undefined}
              aria-checked={platform === p}
              tone="solid"
              active={platform === p}
              onClick={() => setPlatform(p)}
            >
              <PlatformLogos
                platforms={[p]}
                size={14}
              />
              {p}
            </ChipButton>
          ))}
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] text-t2">
          Channel handle or URL
          <TextInput
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@namachannel"
          />
        </label>
      </div>
    </Modal>
  );
}
