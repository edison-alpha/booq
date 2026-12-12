"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useCalendarSync, useConnectGoogle, useSocialSync } from "@/lib/api/connect";
import { useSaveCredentials } from "@/lib/api/hermes";
import { Button } from "@/components/button/button";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";
import type { Item } from "@/modules/Integrations/@types/type";
import { HermesPanel } from "@/modules/Integrations/components/hermes";

/** The connect controls that fit how this integration really connects. */
export function Connector({ x }: { x: Item }) {
  const { save, clear } = useSaveCredentials();
  const [key, setKey] = useState("");
  const [url, setUrl] = useState("");
  const google = useConnectGoogle();
  const sync = useCalendarSync();
  const social = useSocialSync();

  if (x.connect === "hermes")
    return <HermesPanel only={x.id === "gemini" ? "gemini" : undefined} />;
  if (x.connect === "google")
    return (
      <div className="flex flex-col gap-2.5">
        <Button
          variant="primary"
          icon="plug"
          disabled={google.isPending}
          onClick={() =>
            google.mutate(x.id === "youtube" ? "youtube" : "calendar", {
              onError: (er) => toast.error(er.message),
            })
          }
        >
          {x.on ? "Connect another with Google" : "Connect with Google"}
        </Button>
        {x.id === "googlecalendar" && x.on && (
          <Button
            icon="refresh"
            disabled={sync.isPending}
            onClick={() =>
              sync.mutate(undefined, {
                onSuccess: (r) =>
                  toast.success(
                    `Calendar synced: ${r.created} added, ${r.updated} moved, ${r.removed} removed.`,
                  ),
                onError: (er) => toast.error(er.message),
              })
            }
          >
            Sync now
          </Button>
        )}
        {x.on && <Disconnect x={x} />}
      </div>
    );
  if (x.connect === "none")
    return (
      <span className="text-[13px] text-t3">
        Not available yet. It will connect from here once it is built.
      </span>
    );

  const isUrl = x.connect === "service_url";
  return (
    <form
      className="flex flex-col gap-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(
          { id: x.id, apiKey: key.trim() || undefined, url: isUrl ? url.trim() : undefined },
          {
            onSuccess: () => {
              setKey("");
              setUrl("");
              toast.success(`${x.name} saved.`);
            },
            onError: (er) => toast.error(er.message),
          },
        );
      }}
    >
      {isUrl && (
        <Field
          label="Server URL"
          htmlFor={`${x.id}-url`}
          hint="An OpenAI-compatible text-to-speech server."
        >
          <TextInput
            id={`${x.id}-url`}
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://tts.example.com/v1"
            required
          />
        </Field>
      )}
      <Field
        label={isUrl ? "API key (optional)" : "API key"}
        htmlFor={`${x.id}-key`}
        hint="Encrypted on the server. It is never shown again."
      >
        <TextInput
          id={`${x.id}-key`}
          type="password"
          autoComplete="off"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder={x.on ? "Paste a new key to replace it" : "Paste the key"}
          required={!isUrl}
        />
      </Field>
      <Button
        type="submit"
        variant="primary"
        icon="plug"
        disabled={save.isPending}
      >
        {x.on ? "Replace" : "Connect"}
      </Button>
      {x.id === "ayrshare" && x.on && (
        <Button
          type="button"
          icon="refresh"
          disabled={social.isPending}
          onClick={() =>
            social.mutate(undefined, {
              onSuccess: (r) => toast.success(`${r.accounts} social account(s) found and added.`),
              onError: (er) => toast.error(er.message),
            })
          }
        >
          Find my linked accounts
        </Button>
      )}
      {x.on && <Disconnect x={x} />}
    </form>
  );
}

function Disconnect({ x }: { x: Item }) {
  const { clear } = useSaveCredentials();
  return (
    <Button
      type="button"
      icon="close"
      className="text-red"
      disabled={clear.isPending}
      onClick={() =>
        clear.mutate(x.id, {
          onSuccess: () => toast.success(`${x.name} disconnected.`),
          onError: (er) => toast.error(er.message),
        })
      }
    >
      Disconnect
    </Button>
  );
}
