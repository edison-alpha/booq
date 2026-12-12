"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useConnectGoogle, useSocialSync } from "@/lib/api/connect";
import { useIntegrations } from "@/lib/api/resources";
import { PLATFORMS, type Platform } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Logo } from "@/components/icon/logo";
import { Modal } from "@/components/modal/modal";
import { OptionCard } from "@/components/button/chip-button";

/** YouTube connects through Google. The other platforms connect through the publishing hub, then show up here. */
export function ConnectDialog({
  open,
  platform,
  onClose,
}: {
  open: boolean;
  platform: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const google = useConnectGoogle();
  const sync = useSocialSync();
  const hub = useIntegrations().data?.data.find((i) => i.id === "ayrshare");
  const [p, setP] = useState<Platform>("YouTube");
  const cur = (
    platform && (PLATFORMS as readonly string[]).includes(platform) ? platform : p
  ) as Platform;
  const isYoutube = cur === "YouTube";

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`Connect ${cur}`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          {isYoutube ? (
            <Button
              variant="primary"
              icon="plug"
              disabled={google.isPending}
              onClick={() => google.mutate("youtube", { onError: (e) => toast.error(e.message) })}
            >
              Continue with Google
            </Button>
          ) : hub?.enabled ? (
            <Button
              variant="primary"
              icon="refresh"
              disabled={sync.isPending}
              onClick={() =>
                sync.mutate(undefined, {
                  onSuccess: (r) => {
                    toast.success(`${r.accounts} linked account(s) found.`);
                    onClose();
                  },
                  onError: (e) => toast.error(e.message),
                })
              }
            >
              Find my linked accounts
            </Button>
          ) : (
            <Button
              variant="primary"
              icon="plug"
              onClick={() => {
                onClose();
                router.push("/integrations/ayrshare");
              }}
            >
              Set up publishing
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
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
        <span className="text-xs text-t3">
          {isYoutube
            ? "You sign in on Google's own page and allow booq to upload videos to your channel. booq never sees your password."
            : hub?.enabled
              ? `Link ${cur} in your publishing hub account first, then find it here.`
              : `${cur} publishes through the social publishing hub. Add its API key under Integrations, link ${cur} there, then come back.`}
        </span>
      </div>
    </Modal>
  );
}
