"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { usePrefs, useUpdateWorkspace, useWorkspaces } from "@/lib/api/resources";
import type { Workspace } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { PageHead } from "@/components/layout/page-head";
import { Skeleton } from "@/components/loading/skeleton";
import { ErrorState } from "@/components/empty/error-state";
import { SECTIONS } from "@/modules/Settings/utils/constant";
import { Body } from "@/modules/Settings/components/body";

export function Settings() {
  const [section, setSection] = useQueryState(
    "s",
    parseAsStringLiteral(SECTIONS.map((s) => s.id)).withDefault("general"),
  );
  const wsName = useUi((u) => u.workspace);
  const wsQ = useWorkspaces();
  const prefsQ = usePrefs();
  const update = useUpdateWorkspace();

  const ws = wsQ.data?.data.find((w) => w.name === wsName) ?? wsQ.data?.data[0];
  const [draft, setDraft] = useState<Partial<Workspace>>({});
  useEffect(() => setDraft({}), [ws?.id]);

  if (wsQ.isPending || prefsQ.isPending)
    return (
      <div
        className="flex flex-col gap-4"
        aria-busy="true"
        aria-label="Loading"
      >
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96" />
      </div>
    );
  if (wsQ.isError)
    return (
      <ErrorState
        message={wsQ.error.message}
        onRetry={() => wsQ.refetch()}
      />
    );
  if (prefsQ.isError)
    return (
      <ErrorState
        message={prefsQ.error.message}
        onRetry={() => prefsQ.refetch()}
      />
    );
  if (!ws)
    return (
      <ErrorState
        message="No workspace found."
        onRetry={() => wsQ.refetch()}
      />
    );

  const w = { ...ws, ...draft };
  const dirty = Object.keys(draft).length > 0;
  const set = <K extends keyof Workspace>(k: K, v: Workspace[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));
  const save = () =>
    update.mutate(
      { id: ws.id, ...draft },
      {
        onSuccess: () => {
          toast.success("Settings saved.");
          setDraft({});
        },
        onError: (e) => toast.error(e.message),
      },
    );

  return (
    <>
      <PageHead
        title="Settings"
        subtitle={`Settings for ${ws.name}.`}
        actions={
          <Button
            variant="primary"
            icon="check"
            disabled={!dirty || update.isPending}
            onClick={save}
          >
            {update.isPending ? "Saving..." : "Save changes"}
          </Button>
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav
          aria-label="Settings sections"
          className="flex gap-0.5 overflow-x-auto rounded-card bg-s1 p-2 lg:sticky lg:top-20 lg:flex-col"
        >
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              aria-current={section === s.id ? "page" : undefined}
              onClick={() => void setSection(s.id)}
              className={cn(
                "mi shrink-0 whitespace-nowrap lg:w-full",
                section === s.id ? "bg-s2" : "text-t2",
                s.id === "danger" && "text-red",
              )}
            >
              <Icon
                name={s.icon}
                size={16}
              />
              {s.label}
            </button>
          ))}
        </nav>
        <div className="flex min-w-0 flex-col gap-4">
          <Body
            id={section}
            w={w}
            set={set}
            prefs={prefsQ.data}
          />
        </div>
      </div>
    </>
  );
}
