"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/card/card";
import { Icon } from "@/components/icon/icon";
import { PageHead } from "@/components/layout/page-head";
import {
  AI_PROMPT,
  CONNECTOR_URL,
  API_URL,
  LOCAL_CLI,
  LOCAL_JSON,
  MCP_URL,
  REMOTE_CLI,
  REMOTE_JSON,
  TOOLS,
  TROUBLE,
} from "@/modules/Docs/utils/content";

/** A block of text someone is meant to copy, with a button that does it. */
function CopyBlock({ label, text }: { label: string; text: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      toast.error("Copying is blocked in this browser. Select the text and copy it by hand.");
    }
  };
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <span className="flex-1 text-[13px] font-semibold">{label}</span>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-s2 px-3 text-xs font-semibold outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <Icon
            name={done ? "check" : "copy"}
            size={14}
          />
          {done ? "Copied" : "Copy"}
        </button>
      </div>
      <pre
        tabIndex={0}
        className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-s2 p-3.5 text-xs leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-blue2"
      >
        {text}
      </pre>
    </div>
  );
}

const SECTIONS = [
  ["connect", "Connect an AI"],
  ["prompt", "Paste to your AI"],
  ["tools", "Tools"],
  ["help", "Troubleshooting"],
] as const;

export function Docs() {
  return (
    <>
      <PageHead
        title="Docs"
        subtitle="Let Claude Code, Cursor or any MCP-capable AI work inside booq: plan projects, manage tasks, attach files and get a review of what to fix in a video."
      />
      <nav
        aria-label="On this page"
        className="flex flex-wrap gap-2"
      >
        {SECTIONS.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="rounded-full bg-s1 px-3.5 py-1.5 text-[13px] font-semibold text-t2 outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2"
          >
            {label}
          </a>
        ))}
      </nav>

      <Card id="connect">
        <h2 className="text-[15px] font-bold">Connect an AI</h2>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[13px] text-t2">
          <li>
            Create a key in{" "}
            <Link
              href="/settings?s=keys"
              className="font-semibold text-t1 underline underline-offset-2"
            >
              Settings, API keys
            </Link>{" "}
            and copy it. It is shown once. A key belongs to one workspace and acts as an Editor, so
            it cannot publish or approve.
          </li>
          <li>
            To keep an agent&apos;s work apart from your own, make a workspace such as &ldquo;Agent
            work&rdquo; first and create the key inside it.
          </li>
          <li>Replace booq_YOUR_KEY below with your key, then run or paste one of the setups.</li>
          <li>
            Check it: ask the AI to call workspace_overview. It should answer with your name and
            projects counts.
          </li>
        </ol>
        <CopyBlock
          label="Claude Code, remote (nothing to install)"
          text={REMOTE_CLI}
        />
        <CopyBlock
          label="Cursor, Windsurf or Claude Desktop, remote (JSON)"
          text={REMOTE_JSON}
        />
        <CopyBlock
          label="Claude.ai custom connector: paste this as the URL, choose No sign-in, add no headers"
          text={CONNECTOR_URL}
        />
        <p className="text-xs text-t3">
          The Claude connector dialog mistakes a missing sign-in for OAuth, which booq does not
          have. With the key in the address it connects without that step. Treat that address like a
          password: it is never written to the server log, but do not share it.
        </p>
        <p className="text-xs text-t3">
          Remote server: {MCP_URL}. It cannot read files on your computer, so attach_file there
          takes a url. To upload a file from your own disk, use the local setup, which needs{" "}
          <a
            href="https://bun.sh"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            Bun
          </a>{" "}
          and the booq-mcp folder from the repository (run bun install inside it once).
        </p>
        <CopyBlock
          label={`Claude Code, local (API ${API_URL})`}
          text={LOCAL_CLI}
        />
        <CopyBlock
          label="Any client, local (JSON)"
          text={LOCAL_JSON}
        />
        <p className="text-xs text-t3">
          Hermes (Muse and other providers): put the same command, args and env under mcp_servers in
          its config.yaml.
        </p>
      </Card>

      <Card id="prompt">
        <h2 className="text-[15px] font-bold">Paste to your AI</h2>
        <p className="text-[13px] text-t2">
          Give this to the AI once the connection works. It sets the rules and the loop: attach,
          review, fix, attach the new version, review again.
        </p>
        <CopyBlock
          label="Instructions for the AI"
          text={AI_PROMPT}
        />
      </Card>

      <Card id="tools">
        <h2 className="text-[15px] font-bold">Tools</h2>
        <dl className="flex flex-col">
          {TOOLS.map(([name, what]) => (
            <div
              key={name}
              className="flex flex-col gap-0.5 border-t border-white/5 py-2.5 first:border-t-0 sm:flex-row sm:gap-4"
            >
              <dt className="shrink-0 break-words font-mono text-xs font-semibold sm:w-72">
                {name}
              </dt>
              <dd className="text-[13px] text-t2">{what}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-t3">
          Publishing, approving a storyboard and spending decisions always stay with a person in
          this app.
        </p>
      </Card>

      <Card id="help">
        <h2 className="text-[15px] font-bold">Troubleshooting</h2>
        <dl className="flex flex-col">
          {TROUBLE.map(([problem, fix]) => (
            <div
              key={problem}
              className="flex flex-col gap-0.5 border-t border-white/5 py-2.5 first:border-t-0"
            >
              <dt className="break-words text-[13px] font-semibold">{problem}</dt>
              <dd className="text-[13px] text-t2">{fix}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </>
  );
}
