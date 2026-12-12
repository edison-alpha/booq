"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";
import { useApiKeys, useCreateKey, useDeleteKey } from "@/lib/api/resources";
import { Button, IconButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Modal } from "@/components/modal/modal";
import { Card } from "@/components/card/card";
import { Skeleton } from "@/components/loading/skeleton";
import { SectionHead } from "@/components/layout/section-head";
import { ErrorState } from "@/components/empty/error-state";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";

export function KeysCard() {
  const q = useApiKeys();
  const create = useCreateKey();
  const del = useDeleteKey();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const keys = q.data?.data ?? [];

  const close = () => {
    setOpen(false);
    setName("");
    setSecret(null);
  };
  const submit = () =>
    create.mutate(name, {
      onSuccess: (k) => setSecret(k.secret),
      onError: (e) => toast.error(e.message),
    });

  return (
    <Card>
      <SectionHead
        title="API keys"
        subtitle="For n8n, Zapier or your own scripts. Keys are shown once when made."
        actions={
          <Button
            size="sm"
            variant="primary"
            icon="plus"
            onClick={() => setOpen(true)}
          >
            New key
          </Button>
        }
      />
      {q.isPending && <Skeleton className="h-14" />}
      {q.isError && (
        <ErrorState
          message={q.error.message}
          onRetry={() => q.refetch()}
        />
      )}
      {q.isSuccess && keys.length === 0 && (
        <span className="text-[13px] text-t3">No keys yet.</span>
      )}
      {keys.map((k) => (
        <div
          key={k.id}
          className="flex items-center gap-3 rounded-[14px] bg-s2 px-3.5 py-3"
        >
          <Icon
            name="key"
            size={16}
          />
          <span className="flex min-w-0 flex-1 flex-col">
            <b className="truncate text-[13px]">{k.name}</b>
            <span className="text-xs text-t3">
              Created {formatDistanceToNowStrict(new Date(k.createdAt))} ago
              {k.lastUsed ? ` · last used ${k.lastUsed}` : " · never used"}
            </span>
          </span>
          <span className="hidden font-mono text-xs text-t3 sm:block">booq_••••••••</span>
          <IconButton
            icon="trash"
            label={`Delete key ${k.name}`}
            tone="plain"
            small
            onClick={() =>
              del.mutate(k.id, {
                onSuccess: () => toast.success("Key deleted."),
                onError: (e) => toast.error(e.message),
              })
            }
          />
        </div>
      ))}
      <Modal
        open={open}
        onOpenChange={(o) => !o && close()}
        title={secret ? "Copy your key now" : "New API key"}
        footer={
          secret ? (
            <>
              <Button
                onClick={() =>
                  navigator.clipboard.writeText(secret).then(
                    () => toast.success("Key copied."),
                    () => toast.error("Could not copy the key."),
                  )
                }
                icon="copy"
              >
                Copy key
              </Button>
              <Button
                variant="primary"
                onClick={close}
              >
                Done
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="quiet"
                onClick={close}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={!name.trim() || create.isPending}
                onClick={submit}
              >
                {create.isPending ? "Creating..." : "Create key"}
              </Button>
            </>
          )
        }
      >
        {secret ? (
          <div className="flex flex-col gap-2">
            <code className="break-all rounded-xl bg-s2 px-3.5 py-3 font-mono text-[13px]">
              {secret}
            </code>
            <span className="text-xs text-t3">
              You will not see this key again. Store it somewhere safe.
            </span>
          </div>
        ) : (
          <Field
            label="Name"
            htmlFor="key-name"
          >
            <TextInput
              id="key-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && name.trim() && submit()}
              placeholder="For example n8n production"
            />
          </Field>
        )}
      </Modal>
    </Card>
  );
}
