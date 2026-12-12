"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { C } from "@/lib/pipeline-meta";
import { useUi } from "@/lib/stores/ui-store";
import { Button } from "@/components/button/button";
import { Logo } from "@/components/icon/logo";
import { BackLink } from "@/components/layout/back-link";
import { NotFound } from "@/components/not-found/not-found";
import { Card } from "@/components/card/card";
import { Chip } from "@/components/badge/chip";
import { PageHead } from "@/components/layout/page-head";
import { Skeleton } from "@/components/loading/skeleton";
import { ErrorState } from "@/components/empty/error-state";
import { Tabs } from "@/components/tabs/tabs";
import { useItems } from "@/modules/Integrations/hooks/useItems";
import { GROUPS, LOGO, TABS } from "@/modules/Integrations/utils/constant";
import { Panel } from "@/modules/Integrations/components/panel";
import { SearchInput } from "@/components/input/search-input";

export function Integrations() {
  const { items, pending, error } = useItems();
  const openModal = useUi((u) => u.openModal);
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("All"));
  const [selId, setSel] = useQueryState("open", parseAsString);
  const [query, setQuery] = useState("");
  const list = items.filter((x) => !query || x.name.toLowerCase().includes(query.toLowerCase()));
  const sel = items.find((x) => x.id === selId);
  return (
    <>
      <PageHead
        title="Integrations"
        subtitle="Connect the tools booq and the agent can use. Nothing here touches a real account in mock mode."
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => openModal("mcp")}
          >
            Add custom MCP
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          label="Filter"
          value={tab}
          onChange={(v) => void setTab(v)}
          items={TABS.map((t) => ({ value: t, label: t }))}
        />
        <span className="flex-1" />
        <SearchInput
          label="Search integrations"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search integrations"
          className="w-56"
          inputClassName="bg-s1"
        />
      </div>
      {pending && <Skeleton className="h-64" />}
      {error && (
        <ErrorState
          message={error.message}
          onRetry={() => location.reload()}
        />
      )}
      {!pending && !error && (
        <div className={cn("grid gap-4", sel && "xl:grid-cols-[1fr_360px]")}>
          <div className="flex min-w-0 flex-col gap-5">
            {GROUPS.map((g) => {
              const l = list.filter(
                (x) => x.group === g && (tab === "All" || (tab === "Connected" ? x.on : !x.on)),
              );
              if (!l.length) return null;
              return (
                <section
                  key={g}
                  aria-label={g}
                  className="flex flex-col gap-2.5"
                >
                  <div className="flex items-center gap-2">
                    <b>{g}</b>
                    <span className="text-[13px] text-t3">
                      {l.filter((x) => x.on).length} of {l.length} on
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
                    {l.map((x) => (
                      <button
                        key={x.id}
                        aria-pressed={selId === x.id}
                        onClick={() => void setSel(selId === x.id ? null : x.id)}
                        className={cn(
                          "flex flex-col items-start gap-2.5 rounded-card bg-s1 p-4 text-left transition hover:bg-s2",
                          selId === x.id && "ring-1 ring-blue",
                        )}
                      >
                        <span className="flex w-full items-center">
                          <Logo
                            name={LOGO[x.id] ?? x.id}
                            size={32}
                          />
                          <span className="flex-1" />
                          {x.on ? <Chip color={C.green}>Connected</Chip> : <Chip>Off</Chip>}
                        </span>
                        <b className="text-[13px]">{x.name}</b>
                        <span className="w-full truncate text-xs text-t3">{x.description}</span>
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
            {list.length === 0 && (
              <Card className="items-center py-10 text-[13px] text-t2">
                No integration matches &ldquo;{query}&rdquo;.
              </Card>
            )}
          </div>
          {sel && (
            <Panel
              x={sel}
              onClose={() => void setSel(null)}
            />
          )}
        </div>
      )}
    </>
  );
}

export function IntegrationDetail({ id }: { id: string }) {
  const { items, pending, error } = useItems();
  if (pending) return <Skeleton className="h-96" />;
  if (error)
    return (
      <ErrorState
        message={error.message}
        onRetry={() => location.reload()}
      />
    );
  const x = items.find((i) => i.id === id);
  if (!x)
    return (
      <NotFound
        what="Integration"
        backHref="/integrations"
        backLabel="Integrations"
      />
    );
  const rows: string[][] = [];
  return (
    <>
      <BackLink href="/integrations">Integrations</BackLink>
      <PageHead
        title={x.name}
        subtitle={x.description}
        actions={x.on ? <Chip color={C.green}>Connected</Chip> : <Chip>Off</Chip>}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card>
          <h2 className="text-[15px] font-bold">What it does</h2>
          <span className="text-[13px] text-t2">
            {x.group === "AI models"
              ? "Used to write scripts, captions and replies. Your brand voice is sent with each request."
              : x.social
                ? "Posts the shorts you approve and reads stats and comments."
                : "Moves files and events between booq and this tool."}
          </span>
          <h2 className="text-[15px] font-bold">Recent activity</h2>
          {rows.length ? (
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-xs text-t3">
                  <th className="py-2 font-medium">When</th>
                  <th className="font-medium">What</th>
                  <th className="font-medium">By</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r[0]}
                    className="border-t border-white/5"
                  >
                    {r.map((c, i) => (
                      <td
                        key={i}
                        className="py-2.5"
                      >
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <span className="text-[13px] text-t3">
              No activity yet. Connect it to see logs here.
            </span>
          )}
        </Card>
        <Panel
          x={x}
          detailLink={false}
        />
      </div>
    </>
  );
}
