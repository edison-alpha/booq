"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useUi } from "@/lib/stores/ui-store";
import { Button, IconButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";
import { Segmented } from "@/components/tabs/segmented";
import { Card } from "@/components/card/card";
import type { Item } from "@/modules/Integrations/@types/type";
import { LOGO, PANEL_TABS } from "@/modules/Integrations/utils/constant";
import { UsedBy } from "@/modules/Integrations/components/used-by";
import { Connector } from "@/modules/Integrations/components/connector";

export function Panel({
  x,
  onClose,
  detailLink = true,
}: {
  x: Item;
  onClose?: () => void;
  detailLink?: boolean;
}) {
  const router = useRouter();
  const openModal = useUi((u) => u.openModal);
  const [tab, setTab] = useState<(typeof PANEL_TABS)[number]>("Permissions");
  const perms = x.social
    ? ["Read posts and stats", "Publish posts you approve", "Read and reply to comments"]
    : x.group === "AI models"
      ? ["Write scripts and captions", "Use your brand voice", "Spend up to your daily budget"]
      : ["Read files you pick", "Create events and pages"];
  return (
    <Card className="h-fit">
      <div className="flex items-center gap-3">
        <Logo
          name={LOGO[x.id] ?? x.id}
          size={36}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <b>{x.name}</b>
          <span className="text-xs text-t3">{x.group}</span>
        </div>
        {onClose && (
          <IconButton
            icon="close"
            label="Close panel"
            tone="plain"
            small
            onClick={onClose}
          />
        )}
      </div>
      <Segmented
        label="Panel"
        value={tab}
        onChange={setTab}
        options={PANEL_TABS.map((t) => ({ value: t, label: t }))}
      />
      {tab === "Permissions" &&
        perms.map((t) => (
          <div
            key={t}
            className="flex items-center gap-2.5 text-[13px]"
          >
            <Icon
              name="check"
              size={15}
              className="text-green"
            />
            <span className="flex-1">{t}</span>
          </div>
        ))}
      {tab === "Settings" && (
        <>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`used-${x.id}`}
              className="text-xs font-medium text-t3"
            >
              Used by
            </label>
            <UsedBy
              id={`used-${x.id}`}
              first={x.group === "AI models" ? "Script Studio, Agent" : "Composer, Calendar"}
            />
          </div>
          <span className="text-xs text-t3">
            {x.on ? (x.note ?? "Connected") : "Not connected yet"}
          </span>
        </>
      )}
      {tab === "Logs" && (
        <span className="text-[13px] text-t3">
          Activity for this connection is not recorded yet.
        </span>
      )}
      {x.social ? (
        x.on && x.accountId ? (
          <Button
            icon="arrowRight"
            onClick={() => router.push(`/accounts/${x.accountId}`)}
          >
            Manage in Accounts
          </Button>
        ) : (
          <Button
            variant="primary"
            icon="plug"
            onClick={() => openModal("connect", x.id)}
          >
            Connect {x.name}
          </Button>
        )
      ) : (
        <Connector x={x} />
      )}
      {detailLink && (
        <Link
          href={`/integrations/${x.id}`}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-s2 text-sm font-medium hover:bg-s3"
        >
          <Icon
            name="arrowUpRight"
            size={16}
          />
          Open details
        </Link>
      )}
    </Card>
  );
}
