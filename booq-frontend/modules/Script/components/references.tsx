"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useAssets } from "@/lib/api/resources";
import { useReferenceActions, useReferences, useStoryboard } from "@/lib/api/studio";
import type { CreateReferenceInput, Reference, ReferenceKind } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { C } from "@/lib/pipeline-meta";
import { Button, IconButton } from "@/components/button/button";
import { Chip } from "@/components/badge/chip";
import { Card } from "@/components/card/card";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { Icon } from "@/components/icon/icon";
import { TextArea, TextInput } from "@/components/input/text-input";
import { Skeleton } from "@/components/loading/skeleton";
import { Select } from "@/components/select/select";
import { Segmented } from "@/components/tabs/segmented";
import type { IconName } from "@/lib/icons";
import { field, label } from "@/modules/Script/utils/constant";

const KIND: Record<ReferenceKind, { label: string; icon: IconName; color: string }> = {
  link: { label: "Link", icon: "link", color: C.blue },
  asset: { label: "From library", icon: "folder", color: C.green },
  note: { label: "Note", icon: "doc", color: C.amber },
};

const fail = (e: Error) => toast.error(e.message);

export function ReferencesTab({ shortId }: { shortId: string }) {
  const q = useReferences(shortId);
  const board = useStoryboard(shortId);
  const assets = useAssets();
  const act = useReferenceActions(shortId);
  const [kind, setKind] = useState<ReferenceKind>("link");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [assetId, setAssetId] = useState("");
  const [note, setNote] = useState("");

  const pool = (assets.data?.data ?? []).filter((a) => a.kind !== "Brand" || kind === "asset");
  const panels = board.data?.panels ?? [];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input: CreateReferenceInput = { kind, title, url, assetId, note };
    act.add.mutate(input, {
      onSuccess: () => {
        toast.success("Reference added.");
        setTitle("");
        setUrl("");
        setAssetId("");
        setNote("");
      },
      onError: fail,
    });
  };

  const togglePanel = (r: Reference, panelId: string) =>
    act.update.mutate(
      {
        id: r.id,
        panelIds: r.panelIds.includes(panelId)
          ? r.panelIds.filter((x) => x !== panelId)
          : [...r.panelIds, panelId],
      },
      { onError: fail },
    );

  return (
    <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
      <Card className="h-fit gap-3 p-4">
        <h2 className="text-[15px] font-bold">Add reference</h2>
        <p className="text-[13px] text-t2">
          Anything the storyboard and the video should follow: a video you like, a photo from the
          library, or a written rule.
        </p>
        <Segmented
          label="Reference type"
          value={kind}
          onChange={setKind}
          options={(Object.keys(KIND) as ReferenceKind[]).map((k) => ({
            value: k,
            label: KIND[k].label,
          }))}
        />
        <form
          onSubmit={submit}
          className="flex flex-col gap-3"
        >
          <div className={field}>
            <label
              htmlFor="ref-title"
              className={label}
            >
              Title
            </label>
            <TextInput
              className="h-9 text-[13px]"
              id="ref-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What this reference shows"
            />
          </div>
          {kind === "link" && (
            <div className={field}>
              <label
                htmlFor="ref-url"
                className={label}
              >
                Link
              </label>
              <TextInput
                className="h-9 text-[13px]"
                id="ref-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://"
              />
            </div>
          )}
          {kind === "asset" && (
            <div className={field}>
              <span className={label}>Asset</span>
              {assets.isError ? (
                <span className="text-[13px] text-red">{assets.error.message}</span>
              ) : (
                <Select
                  label="Asset"
                  variant="field"
                  className="h-9 text-[13px]"
                  value={assetId}
                  placeholder={assets.isPending ? "Loading assets…" : "Choose from the library"}
                  onChange={(v) => {
                    setAssetId(v);
                    if (!title) setTitle(pool.find((a) => a.id === v)?.name ?? "");
                  }}
                  options={pool.map((a) => ({ value: a.id, label: `${a.name} · ${a.kind}` }))}
                />
              )}
            </div>
          )}
          <div className={field}>
            <label
              htmlFor="ref-note"
              className={label}
            >
              {kind === "note" ? "Note" : "What to take from it (optional)"}
            </label>
            <TextArea
              className="py-2 text-[13px]"
              id="ref-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                kind === "note"
                  ? "Example: keep every close-up under 2 seconds"
                  : "Example: the pacing of the first 5 seconds"
              }
            />
          </div>
          <Button
            variant="primary"
            icon="plus"
            disabled={act.add.isPending}
          >
            Add reference
          </Button>
        </form>
      </Card>

      <div className="flex min-w-0 flex-col gap-3">
        {q.isError && (
          <ErrorState
            message={q.error.message}
            onRetry={() => q.refetch()}
          />
        )}
        {q.isPending && <Skeleton className="h-40" />}
        {q.data && q.data.data.length === 0 && (
          <EmptyState
            icon="attach"
            title="No references yet"
            hint="Add a link, a library asset, or a note. Then attach it to the panels it should guide."
          />
        )}
        {q.data?.data.map((r) => {
          const k = KIND[r.kind];
          const asset = r.assetId ? assets.data?.data.find((a) => a.id === r.assetId) : null;
          return (
            <Card
              key={r.id}
              className="gap-2 p-3.5"
            >
              <div className="flex items-center gap-2.5">
                <Icon
                  name={k.icon}
                  size={18}
                  className="shrink-0 text-t3"
                />
                <b className="min-w-0 flex-1 truncate text-[14px]">{r.title}</b>
                <Chip color={k.color}>{k.label}</Chip>
                <IconButton
                  icon="trash"
                  label={`Remove reference ${r.title}`}
                  tone="plain"
                  small
                  disabled={act.remove.isPending}
                  onClick={() =>
                    act.remove.mutate(r.id, {
                      onSuccess: () => toast.success("Reference removed."),
                      onError: fail,
                    })
                  }
                />
              </div>
              {r.url && (
                <a
                  href={r.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="truncate text-[13px] text-blue hover:underline"
                >
                  {r.url}
                </a>
              )}
              {r.assetId && (
                <Link
                  href={`/assets/${r.assetId}`}
                  className="text-[13px] text-blue hover:underline"
                >
                  {asset ? `${asset.name} (${asset.kind})` : r.assetId}
                </Link>
              )}
              {r.note && <p className="text-[13px] text-t2">{r.note}</p>}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-t3">Guides panels:</span>
                {panels.length === 0 && (
                  <span className="text-xs text-t3">Plan the storyboard to attach panels.</span>
                )}
                {panels.map((p, i) => {
                  const on = r.panelIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={on}
                      aria-label={`Panel ${i + 1}`}
                      onClick={() => togglePanel(r, p.id)}
                      className={cn(
                        "h-7 min-w-7 rounded-lg px-2 text-xs font-semibold transition",
                        on ? "bg-blue text-white" : "bg-s2 text-t2 hover:bg-s3",
                      )}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
