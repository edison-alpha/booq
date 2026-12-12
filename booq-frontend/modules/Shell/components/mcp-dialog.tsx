"use client";

import { useConnectors } from "@/lib/stores/connectors-store";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useUpdateIntegration } from "@/lib/api/resources";
import { Button } from "@/components/button/button";
import { Modal } from "@/components/modal/modal";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";

export function McpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const update = useUpdateIntegration();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr("Name the server.");
    try {
      const u = new URL(url);
      if (u.protocol !== "https:" && u.hostname !== "localhost") return setErr("Use an https URL.");
    } catch {
      return setErr("Enter a full URL, like https://mcp.example.com.");
    }
    update.mutate(
      { id: "mcp", enabled: true, note: name.trim() },
      {
        onSuccess: () => {
          toast.success(`${name.trim()} added.`);
          useConnectors.getState().addCustom(name.trim(), url);
          setName("");
          setUrl("");
          onClose();
        },
      },
    );
  };
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Add custom MCP"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            icon="plus"
            onClick={submit}
          >
            Add server
          </Button>
        </>
      }
    >
      <form
        onSubmit={submit}
        className="flex flex-col gap-3.5"
      >
        <Field
          label="Name"
          htmlFor="mcp-name"
        >
          <TextInput
            id="mcp-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErr("");
            }}
            placeholder="My CRM"
          />
        </Field>
        <Field
          label="Server URL"
          htmlFor="mcp-url"
          error={err}
        >
          <TextInput
            id="mcp-url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setErr("");
            }}
            placeholder="https://mcp.example.com"
            inputMode="url"
          />
        </Field>
        <span className="text-xs text-t3">
          The agent can call this server&apos;s tools. It asks before anything that spends money or
          posts.
        </span>
      </form>
    </Modal>
  );
}
