"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { fileToBase64, useDocActions, useDocs } from "@/lib/api/docs";
import type { DocKind } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { ErrorState } from "@/components/empty/error-state";
import { Icon } from "@/components/icon/icon";
import { Skeleton } from "@/components/loading/skeleton";

const KINDS: { kind: DocKind; title: string; hint: string }[] = [
  {
    kind: "prd",
    title: "PRD",
    hint: "What the product is, who it is for, what each video must achieve.",
  },
  {
    kind: "brand_assets",
    title: "Brand assets",
    hint: "Logo rules, characters, mascots, fonts, approved pictures.",
  },
  { kind: "brand_kit", title: "Brand kit", hint: "Colours, tone, do and don't, example posts." },
];

/** The documents every AI task in this workspace reads: PRD, brand assets and brand kit, as .md or .pdf. */
export function BrandLibrary() {
  const docs = useDocs();
  const { add, remove } = useDocActions();
  const [busy, setBusy] = useState<DocKind | null>(null);
  const pickers = useRef<Record<string, HTMLInputElement | null>>({});

  const upload = async (kind: DocKind, file: File | undefined) => {
    if (!file) return;
    const pdf = /\.pdf$/i.test(file.name) || file.type === "application/pdf";
    if (pdf && file.size > 8 * 1024 * 1024) return void toast.error("That PDF is over 8 MB.");
    setBusy(kind);
    try {
      const data = pdf ? await fileToBase64(file) : await file.text();
      const name = file.name.replace(/\.(md|markdown|txt|pdf)$/i, "");
      await add.mutateAsync({ kind, name, format: pdf ? "pdf" : "md", data });
      toast.success(`${name} added. The AI reads it from now on.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The document was not added.");
    } finally {
      setBusy(null);
    }
  };

  const all = docs.data?.data ?? [];
  return (
    <Card>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-[15px] font-bold">Brand library</h2>
        <span className="text-xs text-t3">
          {all.length} document{all.length === 1 ? "" : "s"}
        </span>
      </div>
      <p className="text-[13px] text-t2">
        Upload your PRD, brand assets and brand kit as .md or .pdf. Every script, storyboard,
        picture, caption and Agent reply in this workspace reads them first, on any model.
      </p>
      {docs.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : docs.isError ? (
        <ErrorState
          message={docs.error.message}
          onRetry={() => void docs.refetch()}
        />
      ) : (
        KINDS.map((k) => {
          const mine = all.filter((d) => d.kind === k.kind);
          return (
            <section
              key={k.kind}
              className="flex flex-col gap-2 rounded-xl bg-s2 p-3.5"
            >
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold">{k.title}</div>
                  <div className="text-xs text-t3">{k.hint}</div>
                </div>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => pickers.current[k.kind]?.click()}
                  className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-s3 px-3.5 text-[13px] font-semibold outline-none hover:bg-s3/70 focus-visible:ring-2 focus-visible:ring-blue2 disabled:opacity-50"
                >
                  <Icon
                    name="upload"
                    size={15}
                  />
                  {busy === k.kind ? "Reading…" : "Upload .md or .pdf"}
                </button>
                <input
                  ref={(el) => {
                    pickers.current[k.kind] = el;
                  }}
                  type="file"
                  aria-label={`Upload ${k.title}`}
                  accept=".md,.markdown,.txt,.pdf,text/markdown,text/plain,application/pdf"
                  className="sr-only"
                  onChange={(e) => {
                    void upload(k.kind, e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
              {mine.length === 0 ? (
                <p className="text-xs text-t3">Nothing uploaded yet.</p>
              ) : (
                <ul className="flex flex-col">
                  {mine.map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center gap-3 border-t border-white/5 py-2 first:border-t-0"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">{d.name}</span>
                        <span className="block text-xs text-t3">
                          {d.source.toUpperCase()} · {d.chars.toLocaleString("en-US")} characters
                          read
                        </span>
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${d.name}`}
                        disabled={remove.isPending}
                        onClick={() =>
                          remove.mutate(d.id, {
                            onSuccess: () => toast.success(`${d.name} removed.`),
                            onError: (e) => toast.error(e.message),
                          })
                        }
                        className="grid size-7 shrink-0 place-items-center rounded-full text-t3 outline-none hover:bg-s3 hover:text-red focus-visible:ring-2 focus-visible:ring-blue2"
                      >
                        <Icon
                          name="trash"
                          size={15}
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })
      )}
    </Card>
  );
}
