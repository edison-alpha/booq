"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useConnectAccount } from "@/lib/api/hooks";
import { PLATFORMS, type Platform } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Modal } from "@/components/modal/modal";
import { TextInput } from "@/components/input/text-input";

export function ConnectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const connect = useConnectAccount();
  const [platform, setPlatform] = useState<Platform>("TikTok");
  const [handle, setHandle] = useState("");
  const submit = () =>
    connect.mutate(
      { platform, handle },
      {
        onSuccess: () => {
          toast.success(`${platform} terhubung (simulasi OAuth).`);
          setHandle("");
          onClose();
        },
        onError: (e) => toast.error(e.message),
      },
    );
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Connect account"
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
            onClick={submit}
            disabled={connect.isPending || !handle.trim()}
          >
            {connect.isPending ? "Connecting..." : "Continue to platform"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div
          className="grid grid-cols-3 gap-2"
          role="radiogroup"
          aria-label="Platform"
        >
          {PLATFORMS.map((p) => (
            <button
              key={p}
              role="radio"
              aria-checked={platform === p}
              onClick={() => setPlatform(p)}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-xl p-3 text-[13px] transition",
                platform === p ? "bg-blue text-white" : "bg-s2 hover:bg-s3",
              )}
            >
              <PlatformLogos
                platforms={[p]}
                size={24}
              />
              {p}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] text-t2">
          Account handle
          <TextInput
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@namaakun"
          />
        </label>
        <p className="text-xs text-t3">
          In the real version this opens the permission page for {platform}. For now the account is
          only added to sample data.
        </p>
      </div>
    </Modal>
  );
}
