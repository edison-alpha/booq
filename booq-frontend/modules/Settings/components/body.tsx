"use client";

import type { Prefs, Workspace } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { BrandLibrary } from "@/components/skills/brand-library";
import { WorkspaceSkills } from "@/components/skills/workspace-skills";
import { Select } from "@/components/select/select";
import { SectionHead } from "@/components/layout/section-head";
import type { SectionId } from "@/modules/Settings/@types/type";
import { Field } from "@/components/label/field";
import { TextInput } from "@/components/input/text-input";
import { LANGS, ZONES } from "@/modules/Settings/utils/constant";
import { PostingCard } from "@/modules/Settings/components/posting-card";
import { NotificationsCard } from "@/modules/Settings/components/notifications-card";
import { BillingCards } from "@/modules/Settings/components/billing-cards";
import { KeysCard } from "@/modules/Settings/components/keys-card";
import { SecurityCard } from "@/modules/Settings/components/security-card";
import { DangerCard } from "@/modules/Settings/components/danger-card";

export function Body({
  id,
  w,
  set,
  prefs,
}: {
  id: SectionId;
  w: Workspace;
  set: <K extends keyof Workspace>(k: K, v: Workspace[K]) => void;
  prefs: Prefs;
}) {
  switch (id) {
    case "general":
      return (
        <Card>
          <SectionHead title="Workspace" />
          <Field
            label="Name"
            htmlFor="ws-name"
          >
            <TextInput
              id="ws-name"
              value={w.name}
              onChange={(e) => set("name", e.target.value)}
            />
          </Field>
          <Field
            label="Description"
            htmlFor="ws-about"
          >
            <TextInput
              id="ws-about"
              value={w.about ?? ""}
              onChange={(e) => set("about", e.target.value)}
              placeholder="What this workspace is about"
            />
          </Field>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field
              label="Language"
              htmlFor="ws-lang"
            >
              <Select
                id="ws-lang"
                variant="field"
                label="Language"
                value={w.language ?? "Indonesian"}
                onChange={(v) => set("language", v)}
                options={LANGS}
              />
            </Field>
            <Field
              label="Time zone"
              htmlFor="ws-tz"
            >
              <Select
                id="ws-tz"
                variant="field"
                label="Time zone"
                value={w.timezone ?? ZONES[0]}
                onChange={(v) => set("timezone", v)}
                options={ZONES}
              />
            </Field>
          </div>
        </Card>
      );
    case "voice":
      return (
        <>
          <Card>
            <SectionHead
              title="Style of this workspace"
              subtitle="Every script, storyboard, caption and Agent reply in this workspace follows it"
            />
            <textarea
              aria-label="Style guide"
              rows={6}
              value={w.brandVoice}
              onChange={(e) => set("brandVoice", e.target.value)}
              className="w-full resize-y rounded-xl bg-s2 px-3.5 py-3 text-sm leading-relaxed outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2"
              placeholder="Who this is for, how it sounds, how it looks. For example: calm expert, a little funny, short sentences, warm colours, no clickbait."
            />
            <span className="text-xs text-t3">{w.brandVoice.length} characters</span>
          </Card>
          <Card>
            <SectionHead
              title="Visual style"
              subtitle="How pictures and video look: used for storyboards, picture prompts and the video director"
            />
            <textarea
              aria-label="Visual style"
              rows={4}
              value={w.visualStyle}
              onChange={(e) => set("visualStyle", e.target.value)}
              className="w-full resize-y rounded-xl bg-s2 px-3.5 py-3 text-sm leading-relaxed outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2"
              placeholder="For example: flat illustration, one recurring cartoon host with a red scarf, warm colours, no photorealistic faces, no text inside pictures."
            />
            <span className="text-xs text-t3">{w.visualStyle.length} / 1500 characters</span>
          </Card>
          <BrandLibrary />
          <WorkspaceSkills w={w} />
        </>
      );
    case "posting":
      return (
        <PostingCard
          w={w}
          set={set}
          prefs={prefs}
        />
      );
    case "notifications":
      return <NotificationsCard prefs={prefs} />;
    case "billing":
      return (
        <BillingCards
          w={w}
          set={set}
        />
      );
    case "keys":
      return <KeysCard />;
    case "security":
      return <SecurityCard prefs={prefs} />;
    case "danger":
      return <DangerCard w={w} />;
  }
}
