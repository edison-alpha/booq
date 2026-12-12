"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useUploadAsset } from "@/lib/api/resources";
import { type AssetKind } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Modal } from "@/components/modal/modal";
import { KINDS } from "@/modules/Shell/utils/constant";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";
import { FieldSelect } from "@/modules/Shell/shared/field-select";
import { OptionCard } from "@/components/button/chip-button";

export function UploadDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const up = useUploadAsset();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<AssetKind>("Video");
  const [folder, setFolder] = useState("Raw footage");
  const [err, setErr] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr("Give the file a name.");
    up.mutate(
      { name: name.trim(), kind, size: "12 MB", folder },
      {
        onSuccess: () => {
          toast.success("Uploaded.");
          setName("");
          onClose();
        },
        onError: (x) => setErr(x.message),
      },
    );
  };
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Upload"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            icon="upload"
            onClick={submit}
            disabled={up.isPending}
          >
            Upload
          </Button>
        </>
      }
    >
      <form
        onSubmit={submit}
        className="flex flex-col gap-3.5"
      >
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-white/15 bg-s2 py-8 text-center text-[13px] text-t2 hover:bg-s3">
          <Icon
            name="upload"
            size={26}
          />
          <span>
            Drop files here or <u>browse</u>
          </span>
          <input
            type="file"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setName(f.name);
                setErr("");
              }
            }}
          />
        </label>
        <Field
          label="Name"
          htmlFor="up-name"
          error={err}
        >
          <TextInput
            id="up-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErr("");
            }}
            placeholder="Corn snake final.mp4"
          />
        </Field>
        <div
          className="grid grid-cols-4 gap-2"
          role="radiogroup"
          aria-label="Type"
        >
          {KINDS.map((k) => (
            <OptionCard
              key={k.kind}
              role="radio"
              active={kind === k.kind}
              onClick={() => setKind(k.kind)}
              className="flex-col justify-center gap-1 py-3 text-xs"
            >
              <Icon
                name={k.icon}
                size={20}
              />
              {k.kind}
              <span className="text-[10px] text-t3">{k.hint}</span>
            </OptionCard>
          ))}
        </div>
        <Field
          label="Folder"
          htmlFor="up-folder"
        >
          <FieldSelect
            id="up-folder"
            value={folder}
            onChange={setFolder}
            options={["Raw footage", "Reptile room", "Cat corner", "Small pets", "Brand kit"]}
          />
        </Field>
      </form>
    </Modal>
  );
}
