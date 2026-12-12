"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useCreateWorkspace, useMembers } from "@/lib/api/resources";
import { PLATFORMS } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";
import { Modal } from "@/components/modal/modal";
import { Toggle } from "@/components/toggle/toggle";
import { Checkbox } from "@/components/checkbox/checkbox";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";

import { FieldSelect } from "@/modules/Shell/shared/field-select";

export function NewWorkspaceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateWorkspace();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [lang, setLang] = useState("Indonesian");
  const [copy, setCopy] = useState(true);
  const [acc, setAcc] = useState<string[]>([]);
  const members = useMembers().data?.data ?? [];
  const [mem, setMem] = useState<string[]>(["AR"]);
  const [err, setErr] = useState("");
  const next = (e?: FormEvent) => {
    e?.preventDefault();
    if (step === 0 && !name.trim()) return setErr("Name the workspace.");
    if (step < 2) return setStep(step + 1);
    create.mutate(name.trim(), {
      onSuccess: () => {
        toast.success(`${name.trim()} created.`);
        setStep(0);
        setName("");
        setAbout("");
        onClose();
      },
      onError: (x) => setErr(x.message),
    });
  };
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="New workspace"
      footer={
        <>
          {step > 0 && <Button onClick={() => setStep(step - 1)}>Back</Button>}
          <Button
            variant="primary"
            onClick={() => next()}
            disabled={create.isPending}
          >
            {step === 2 ? "Create workspace" : "Continue"}
          </Button>
        </>
      }
    >
      <ol
        className="flex gap-2 text-xs"
        aria-label="Steps"
      >
        {["Name", "Accounts", "Team"].map((t, i) => (
          <li
            key={t}
            aria-current={step === i ? "step" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1.5",
              step === i
                ? "bg-blue/20 text-blue2"
                : step > i
                  ? "bg-green/15 text-green"
                  : "bg-s2 text-t3",
            )}
          >
            <span className="grid size-4 place-items-center rounded-full bg-black/25 text-[10px]">
              {step > i ? (
                <Icon
                  name="check"
                  size={10}
                />
              ) : (
                i + 1
              )}
            </span>
            {t}
          </li>
        ))}
      </ol>
      <form
        onSubmit={next}
        className="flex flex-col gap-3.5"
      >
        {step === 0 && (
          <>
            <Field
              label="Name"
              htmlFor="ws-name"
              error={err}
            >
              <TextInput
                id="ws-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErr("");
                }}
                placeholder="Workspace name"
              />
            </Field>
            <Field
              label="What it is about"
              htmlFor="ws-about"
            >
              <TextInput
                id="ws-about"
                value={about}
                onChange={(e) => setAbout(e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Language"
                htmlFor="ws-lang"
              >
                <FieldSelect
                  id="ws-lang"
                  value={lang}
                  onChange={setLang}
                  options={["Indonesian", "English", "Both"]}
                />
              </Field>
              <Field
                label="Time zone"
                htmlFor="ws-tz"
              >
                <FieldSelect
                  id="ws-tz"
                  value="WIB"
                  onChange={() => {}}
                  options={["WIB", "WITA", "WIT"]}
                />
              </Field>
            </div>
            <div className="flex items-center gap-3 text-[13px]">
              <span className="flex-1 text-t2">
                Copy brand kit and series from the current workspace
              </span>
              <Toggle
                label="Copy brand kit"
                checked={copy}
                onChange={setCopy}
              />
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <span className="text-[13px] text-t2">
              Connect accounts now or later from Integrations.
            </span>
            {PLATFORMS.slice(0, 4).map((p) => (
              <div
                key={p}
                className="flex items-center gap-3 text-[13px]"
              >
                <Logo
                  name={p}
                  size={22}
                />
                <span className="flex-1">{p}</span>
                {acc.includes(p) ? (
                  <span className="text-green">Added</span>
                ) : (
                  <Button
                    size="sm"
                    type="button"
                    icon="plus"
                    onClick={() => setAcc([...acc, p])}
                  >
                    Add
                  </Button>
                )}
              </div>
            ))}
          </>
        )}
        {step === 2 && (
          <>
            <span className="text-[13px] text-t2">Who should have access?</span>
            {members
              .filter((m) => m.twoFactor !== "pending")
              .map((m) => (
                <label
                  key={m.id}
                  className="flex cursor-pointer items-center gap-3 text-[13px]"
                >
                  <span className="flex-1">{m.name}</span>
                  <Checkbox
                    label={m.name}
                    checked={mem.includes(m.id)}
                    onChange={(on) => setMem(on ? [...mem, m.id] : mem.filter((x) => x !== m.id))}
                  />
                </label>
              ))}
          </>
        )}
      </form>
    </Modal>
  );
}
