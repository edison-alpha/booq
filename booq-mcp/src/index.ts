#!/usr/bin/env bun
/**
 * booq MCP server. Any MCP client can use it.
 *  - stdio (default): the client launches it; set BOOQ_API_KEY in its env.
 *  - HTTP (`--http` or BOOQ_MCP_PORT): remote agents connect to POST /mcp and send their own `Authorization: Bearer booq_…`.
 */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { withKey } from "./client.ts";
import { buildServer } from "./server.ts";

const http = process.argv.includes("--http") || !!process.env.BOOQ_MCP_PORT;

if (!http) {
  await buildServer().connect(new StdioServerTransport());
  // stdout carries the protocol, so diagnostics go to stderr.
  console.error(`booq-mcp (stdio) ready, API ${process.env.BOOQ_API_URL ?? "http://localhost:3400/api"}`);
} else {
  const port = Number(process.env.BOOQ_MCP_PORT ?? 3401);
  Bun.serve({
    port,
    hostname: process.env.BOOQ_MCP_HOST ?? "127.0.0.1",
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname === "/health") return Response.json({ ok: true });
      if (url.pathname !== "/mcp") return new Response("Not found", { status: 404 });
      // Stateless server: there is no session to stream or close, so answer at once instead of holding the request open.
      if (req.method !== "POST") return new Response("Use POST.", { status: 405, headers: { allow: "POST" } });
      const m = req.headers.get("authorization")?.match(/^Bearer (booq_\S+)$/);
      // Clients that cannot send a header (the Claude connector dialog) put the key in the address: /mcp?key=booq_…
      const q = url.searchParams.get("key");
      const key = m?.[1] ?? (q?.startsWith("booq_") ? q : undefined) ?? process.env.BOOQ_API_KEY;
      if (!key) return Response.json({ error: "Send Authorization: Bearer booq_… (a booq API key)." }, { status: 401 });
      // Stateless: each request gets its own server and transport, so one key never sees another's session.
      const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      await buildServer().connect(transport);
      return withKey(key, () => transport.handleRequest(req));
    },
  });
  console.error(`booq-mcp (http) listening on :${port}/mcp, API ${process.env.BOOQ_API_URL ?? "http://localhost:3400/api"}`);
}
