# booq MCP server

Lets any MCP-capable agent (Muse via Hermes, Claude Code, Cursor, and others) read and drive a booq workspace: pipeline, scripts, storyboards, render jobs, calendar, analytics.

It calls the booq REST API with a workspace API key, so booq's own roles apply (an API key acts as Editor; it cannot approve storyboards or publish).

## Setup

1. Start the booq backend (port 3400).
2. In booq, create a key under Settings, API keys. It looks like `booq_…` and is shown once.
3. `bun install` in this folder.

## Connect (stdio, the agent launches it)

```json
{
  "mcpServers": {
    "booq": {
      "command": "bun",
      "args": ["C:/Users/bayum/Downloads/crm-booq/booq-mcp/src/index.ts"],
      "env": { "BOOQ_API_URL": "http://localhost:3400/api", "BOOQ_API_KEY": "booq_..." }
    }
  }
}
```

- Claude Code: `claude mcp add booq -e BOOQ_API_KEY=booq_... -- bun C:/Users/bayum/Downloads/crm-booq/booq-mcp/src/index.ts`
- Hermes (Muse and other providers): add the same block under `mcp_servers:` in its `config.yaml` (`command`, `args`, `env`).

## Connect (HTTP, for remote agents)

`BOOQ_MCP_PORT=3411 bun src/index.ts --http` serves `POST /mcp` (and `GET /health`). Each caller sends its own `Authorization: Bearer booq_…`. It binds to 127.0.0.1; set `BOOQ_MCP_HOST` and put TLS in front before exposing it.

## Tools

Read: `booq_overview`, `list_shorts`, `get_short`, `get_script`, `get_storyboard`, `list_jobs`, `get_job`, `calendar`, `analytics`.

Generate and change: `create_short`, `update_short`, `write_script` (the agent writes), `generate_script` (booq's AI writes), `rewrite_script_beat`, `generate_storyboard`, `save_storyboard`, `regenerate_panel`, `create_job` (create_video, voice_over, captions, thumbnail, …), `request_revision`, `retry_job`, `cancel_job`.

Left to a person in the app: publishing posts, approving storyboards, spending decisions.

## Hosted at mcp.booq.eac01.xyz

Endpoint for agents: `https://mcp.booq.eac01.xyz/mcp` with header `Authorization: Bearer booq_…`.

On the VPS that already runs the backend ([deploy/](deploy/)):

1. DNS: add an `A` record `mcp.booq` → the VPS IP (same as `api.booq`).
2. `cd ~/booq/booq-mcp && bun install`
3. Copy `deploy/booq-mcp.service` to `/etc/systemd/system/`, then `systemctl enable --now booq-mcp`.
4. Copy `deploy/nginx-mcp.booq.eac01.xyz.conf` to `/etc/nginx/sites-enabled/`, run `certbot certonly --nginx -d mcp.booq.eac01.xyz`, then `nginx -t && systemctl reload nginx`.
5. Check: `curl https://mcp.booq.eac01.xyz/health`

Remote client config (Claude Code): `claude mcp add --transport http booq https://mcp.booq.eac01.xyz/mcp --header "Authorization: Bearer booq_..."`

The server holds no keys of its own: every request must carry a booq API key, so revoking a key in booq cuts that agent off.
