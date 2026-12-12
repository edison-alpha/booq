"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useHermesActions, useHermesLogin, useHermesStatus } from "@/lib/api/hermes";
import type { HermesProvider } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Chip } from "@/components/badge/chip";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";
import { Skeleton } from "@/components/loading/skeleton";

/** Accounts and model for the Hermes agent. OAuth accounts sign in through a link and code, API-key accounts take a key. */
export function HermesPanel({ only }: { only?: string }) {
  const status = useHermesStatus();
  if (status.isPending) return <Skeleton className="h-24" />;
  if (status.error)
    return (
      <span
        role="alert"
        className="text-[13px] text-red"
      >
        {status.error.message}
      </span>
    );
  const s = status.data;
  const providers = only ? s.providers.filter((p) => p.id === only) : s.providers;
  return (
    <div className="flex flex-col gap-4">
      {!only && (
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <Chip tone={s.gateway === "online" ? "green" : "red"}>
            {s.gateway === "online"
              ? "Gateway online"
              : s.gateway === "offline"
                ? "Gateway offline"
                : "Gateway not set up"}
          </Chip>
          <span className="text-t2">
            Agent uses <b>{s.provider ?? "its default provider"}</b>
            {s.model ? `, ${s.model}` : ""}
          </span>
        </div>
      )}
      {providers.map((p) => (
        <Provider
          key={p.id}
          p={p}
          active={s.provider === p.id}
          model={s.model}
          baseUrl={s.baseUrl}
        />
      ))}
    </div>
  );
}

function Provider({
  p,
  active,
  model,
  baseUrl,
}: {
  p: HermesProvider;
  active: boolean;
  model: string | null;
  baseUrl: string | null;
}) {
  const act = useHermesActions();
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [url, setUrl] = useState(active ? (baseUrl ?? "") : "");
  const [epModel, setEpModel] = useState(active ? (model ?? "") : "");
  const [useModel, setUseModel] = useState(active ? (model ?? "") : "");
  const [loginId, setLoginId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const login = useHermesLogin(loginId);
  const l = login.data;

  const start = () =>
    act.startLogin.mutate(
      { provider: p.id, label: label.trim() || undefined },
      { onSuccess: (r) => setLoginId(r.id), onError: (e) => toast.error(e.message) },
    );
  const finished = l?.status === "done";
  useEffect(() => {
    if (!finished) return;
    setLoginId(null);
    setLabel("");
    act.refresh();
    toast.success(`${p.name} account connected.`);
    // act.refresh and p.name are stable for the life of a finished sign-in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  return (
    <section
      aria-label={p.name}
      className="flex flex-col gap-3 rounded-xl bg-s2 p-4"
    >
      <div className="flex items-center gap-2">
        <b className="flex-1 text-[14px]">{p.name}</b>
        {active && <Chip tone="green">Used by the agent</Chip>}
      </div>
      {p.warning && (
        <p
          role="note"
          className="rounded-lg bg-amber/10 p-2.5 text-xs text-amber"
        >
          {p.warning}
        </p>
      )}
      {p.kind === "endpoint" ? (
        <span className="text-[13px] text-t3">
          {active && baseUrl
            ? `Using ${baseUrl}`
            : "Any OpenAI-compatible service: your own gateway, OpenRouter, Gemini's compatible URL and others."}
        </span>
      ) : p.accounts.length === 0 ? (
        <span className="text-[13px] text-t3">No accounts connected yet.</span>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {p.accounts.map((a) => (
            <li
              key={`${a.index}-${a.label}`}
              className="flex items-center gap-2 text-[13px]"
            >
              <span className="flex-1 truncate">{a.label}</span>
              <span
                className={a.problem ? "text-xs text-red" : "text-xs text-t3"}
                title={a.problem}
              >
                {a.problem ? "Rejected" : a.type === "oauth" ? "Signed in" : "API key"}
              </span>
              <button
                type="button"
                className="text-xs text-red hover:underline disabled:opacity-50"
                disabled={act.removeAccount.isPending}
                onClick={() =>
                  act.removeAccount.mutate(
                    { provider: p.id, index: a.index },
                    {
                      onSuccess: () => toast.success("Account removed."),
                      onError: (e) => toast.error(e.message),
                    },
                  )
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {p.kind === "endpoint" ? (
        <form
          className="flex flex-col gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            act.endpoint.mutate(
              { baseUrl: url.trim(), apiKey: key.trim() || undefined, model: epModel.trim() },
              {
                onSuccess: () => {
                  setKey("");
                  toast.success("The agent now uses this endpoint.");
                },
                onError: (er) => toast.error(er.message),
              },
            );
          }}
        >
          <Field
            label="Base URL"
            htmlFor={`${p.id}-url`}
            hint="Ends before /chat/completions, for example https://generativelanguage.googleapis.com/v1beta/openai"
          >
            <TextInput
              id={`${p.id}-url`}
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://api.example.com/v1"
              required
            />
          </Field>
          <Field
            label="API key"
            htmlFor={`${p.id}-key`}
            hint={active ? "Leave empty to keep the saved key." : "Stored by Hermes on the server."}
          >
            <TextInput
              id={`${p.id}-key`}
              type="password"
              autoComplete="off"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="Paste the key"
              required={!active}
            />
          </Field>
          <Field
            label="Model"
            htmlFor={`${p.id}-model`}
          >
            <TextInput
              id={`${p.id}-model`}
              value={epModel}
              onChange={(e) => setEpModel(e.target.value)}
              placeholder="Model name the service expects"
              required
            />
          </Field>
          <Button
            type="submit"
            variant="primary"
            icon="plug"
            disabled={act.endpoint.isPending}
          >
            {active ? "Update endpoint" : "Use this endpoint"}
          </Button>
        </form>
      ) : p.kind === "api_key" ? (
        <form
          className="flex flex-col gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            act.addAccount.mutate(
              { provider: p.id, label: label.trim(), apiKey: key.trim() },
              {
                onSuccess: () => {
                  setLabel("");
                  setKey("");
                  toast.success(`${p.name} account added.`);
                },
                onError: (er) => toast.error(er.message),
              },
            );
          }}
        >
          <Field
            label="Account name"
            htmlFor={`${p.id}-label`}
          >
            <TextInput
              id={`${p.id}-label`}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Name this account"
              required
            />
          </Field>
          <Field
            label="API key"
            htmlFor={`${p.id}-key`}
            hint="Stored by Hermes on the server and rotated when one account runs out."
          >
            <TextInput
              id={`${p.id}-key`}
              type="password"
              autoComplete="off"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="Paste the key"
              required
            />
          </Field>
          <Button
            type="submit"
            variant="primary"
            icon="plus"
            disabled={act.addAccount.isPending}
          >
            Add account
          </Button>
        </form>
      ) : loginId && l?.status !== "failed" ? (
        <div className="flex flex-col gap-2.5 text-[13px]">
          {!l?.url ? (
            <span className="text-t2">Starting sign-in…</span>
          ) : (
            <>
              <span>
                1. Open the sign-in page:{" "}
                <a
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-blue2 underline"
                >
                  Open {p.name}
                </a>
              </span>
              {l.code && (
                <span>
                  2. If asked, enter this code:{" "}
                  <b className="select-all tracking-wider">{l.code}</b>
                </span>
              )}
              {l.needsCode ? (
                <form
                  className="flex flex-col gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act.sendCode.mutate(
                      { id: loginId, code },
                      { onError: (er) => toast.error(er.message) },
                    );
                  }}
                >
                  <Field
                    label="Code from the sign-in page"
                    htmlFor={`${p.id}-code`}
                  >
                    <TextInput
                      id={`${p.id}-code`}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="Paste the code"
                      required
                    />
                  </Field>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={act.sendCode.isPending}
                  >
                    Finish sign-in
                  </Button>
                </form>
              ) : (
                <span className="text-t3">
                  Waiting for you to approve. This page updates by itself.
                </span>
              )}
            </>
          )}
          <Button
            size="sm"
            onClick={() => {
              act.cancelLogin.mutate(loginId);
              setLoginId(null);
            }}
          >
            Cancel
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {l?.status === "failed" && (
            <span
              role="alert"
              className="text-[13px] text-red"
            >
              {l.error ?? "The sign-in did not finish."}
            </span>
          )}
          <Field
            label="Account name (optional)"
            htmlFor={`${p.id}-label`}
            hint="Sign in again with another account to add more than one."
          >
            <TextInput
              id={`${p.id}-label`}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="For example: work"
            />
          </Field>
          <Button
            icon="plug"
            disabled={act.startLogin.isPending}
            onClick={() => {
              setLoginId(null);
              start();
            }}
          >
            {p.accounts.length ? "Add another account" : `Sign in to ${p.name}`}
          </Button>
        </div>
      )}

      {p.accounts.length > 0 && !active && (
        <div className="flex items-end gap-2">
          <Field
            label="Model for the agent (optional)"
            htmlFor={`${p.id}-model`}
            className="flex-1"
          >
            <TextInput
              id={`${p.id}-model`}
              value={useModel}
              onChange={(e) => setUseModel(e.target.value)}
              placeholder="Provider default"
            />
          </Field>
          <Button
            disabled={act.use.isPending}
            onClick={() =>
              act.use.mutate(
                { provider: p.id, model: useModel.trim() || undefined },
                {
                  onSuccess: () => toast.success(`The agent now uses ${p.name}.`),
                  onError: (e) => toast.error(e.message),
                },
              )
            }
          >
            Use for the agent
          </Button>
        </div>
      )}
    </section>
  );
}
