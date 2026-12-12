"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useConnectAccount } from "@/lib/api/hooks";
import { PLATFORMS, type Platform } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Logo } from "@/components/icon/logo";
import { Modal } from "@/components/modal/modal";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";
import { OptionCard } from "@/components/button/chip-button";

export function ConnectDialog({
  open,
  platform,
  onClose,
}: {
  open: boolean;
  platform: string | null;
  onClose: () => void;
}) {
  const connect = useConnectAccount();
  const [handle, setHandle] = useState("");
  const [p, setP] = useState<Platform>("TikTok");
  const cur = (
    platform && (PLATFORMS as readonly string[]).includes(platform) ? platform : p
  ) as Platform;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const h = handle.trim() || `@biastudio.${cur.toLowerCase()}`;
    connect.mutate(
      { platform: cur, handle: h.startsWith("@") ? h : `@${h}` },
      {
        onSuccess: () => {
          toast.success(`${cur} is connecting.`);
          setHandle("");
          onClose();
        },
        onError: (x) => toast.error(x.message),
      },
    );
  };
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`Connect ${cur}`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            icon="plug"
            onClick={submit}
            disabled={connect.isPending}
          >
            Continue to {cur}
          </Button>
        </>
      }
    >
      <form
        onSubmit={submit}
        className="flex flex-col gap-3.5"
      >
        {!platform && (
          <div className="grid grid-cols-3 gap-2">
            {PLATFORMS.map((x) => (
              <OptionCard
                key={x}
                active={cur === x}
                onClick={() => setP(x)}
              >
                <Logo
                  name={x}
                  size={20}
                />
                {x}
              </OptionCard>
            ))}
          </div>
        )}
        <Field
          label="Handle (optional)"
          htmlFor="cn-handle"
        >
          <TextInput
            id="cn-handle"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@biastudio"
          />
        </Field>
        <span className="text-xs text-t3">
          You sign in on {cur}&apos;s own page. booq never sees your password. In mock mode the
          sign-in is simulated.
        </span>
      </form>
    </Modal>
  );
}
