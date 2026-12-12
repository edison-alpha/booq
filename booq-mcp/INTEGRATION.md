# booq MCP: how to connect an AI

booq is a project-management tool. Its MCP server lets an AI read projects and tasks, create and update them, comment, **attach files**, and ask booq for a **review of what is weak in an attached video** so it can revise.

Everything below is live. Copy the block you need.

| | |
|---|---|
| Remote MCP (HTTP) | `https://mcp.booq.eac01.xyz/mcp` |
| REST API behind it | `https://api.booq.eac01.xyz/api` |
| Auth | `Authorization: Bearer booq_…` (a workspace API key) |
| Role of a key | Editor. It cannot publish posts, approve storyboards or change spending. Those stay with a person. |

## 1. Get an API key

1. Open booq, then **Settings → API keys → Create key**. (Admins only.)
2. Copy the `booq_…` value. It is shown once.
3. A key belongs to **one workspace**. To keep an agent's work apart from your own, create a workspace such as "Agent work" first and make the key inside it.

## 2. Connect your AI client

### A. Remote (nothing to install): Claude Code

```bash
claude mcp add --transport http booq https://mcp.booq.eac01.xyz/mcp --header "Authorization: Bearer booq_YOUR_KEY"
```

### B. Remote: any client that takes a JSON config (Cursor, Claude Desktop with a remote connector, Windsurf, etc.)

```json
{
  "mcpServers": {
    "booq": {
      "type": "http",
      "url": "https://mcp.booq.eac01.xyz/mcp",
      "headers": { "Authorization": "Bearer booq_YOUR_KEY" }
    }
  }
}
```

### B2. Claude.ai "Add custom connector"

The dialog treats a missing sign-in as OAuth, and booq has no OAuth, so the header route can fail with "Couldn't connect". Put the key in the address instead:

- URL: `https://mcp.booq.eac01.xyz/mcp?key=booq_YOUR_KEY`
- Authentication: **No sign-in**. Leave request headers empty.

The address is a secret: it is excluded from the server log, but do not share it. Revoke the key in Settings, API keys, if it leaks.

### C. Local (needed to upload a file from your own disk by path)

Requires [Bun](https://bun.sh) and this repo's `booq-mcp` folder (`bun install` once inside it).

```bash
claude mcp add booq -e BOOQ_API_URL=https://api.booq.eac01.xyz/api -e BOOQ_API_KEY=booq_YOUR_KEY -- bun /ABSOLUTE/PATH/TO/booq-mcp/src/index.ts
```

JSON form:

```json
{
  "mcpServers": {
    "booq": {
      "command": "bun",
      "args": ["/ABSOLUTE/PATH/TO/booq-mcp/src/index.ts"],
      "env": { "BOOQ_API_URL": "https://api.booq.eac01.xyz/api", "BOOQ_API_KEY": "booq_YOUR_KEY" }
    }
  }
}
```

### D. Hermes (Muse and other providers)

Add the same block (`command`, `args`, `env`) under `mcp_servers:` in Hermes' `config.yaml`.

**Which one?** Use A or B for everything except attaching a file that only exists on your machine by path. A remote server cannot read your disk, so `attach_file` there needs a `url`; for large local files call `prepare_task_upload` and run the curl command it returns. Use C when you want path uploads.

### Check it works

Ask the AI: *"Call workspace_overview."* It should answer with your name and project counts. A `401` means the key is wrong or revoked.

---

## 3. Paste this to your AI

Copy everything in the box and give it to the AI after the connection is set up.

~~~text
You are connected to booq through MCP. booq is a project-management tool: projects hold tasks, tasks hold comments and attached files, and booq's AI can review an attached video. The tools read and change the real data of one workspace.

Rules
- Ground every claim in tool results. Never invent projects, tasks, dates or ids.
- Start with workspace_overview. Refer to projects by display id (P-1) and tasks by display id (T-12) or internal id.
- You cannot delete anything or manage people. Tell the user when that is the next step and stop.
- If a tool returns an error, show the error text to the user and fix the cause. Do not retry blindly.

Plan work
1. list_projects, or create_project (name, description).
2. create_task (project, title, description, priority, assignee, dueDate). Statuses: todo, in_progress, review, done.
3. update_task to move a task or change its fields. comment_task to leave a note for the team.

Attach a file to a task
1. Small files: attach_file with the task id and a path, url or base64 data.
2. Large files or files on another machine: call prepare_task_upload (task id), then run the curl command it returns in a shell on the machine that holds the file. The link works once and expires in 30 minutes.

Review a video attached to a task
1. review_task_video (task id, attachment id). booq's AI inspects 8 frames plus measured facts (size, length, loudness) and returns:
   score, verdict (ready or revise), issues[] each with atSec, area, severity, problem, fix, and a revisionBrief.
   The result is also posted as a comment on the task.
2. If verdict is "revise": remake the video following the issues, highest severity first, using revisionBrief as your brief.
3. Attach the new version to the same task and review again. Stop when verdict is "ready" or after 3 rounds, then tell the user what is left.

Be honest about reviews: booq reviews still frames plus measured facts. It cannot judge audio content or motion, and says so. Do not claim a video is good only because the score is high; report the remaining issues.

Tools
Read: workspace_overview, list_projects, list_tasks, get_task.
Change: create_project, create_task, update_task, comment_task.
Files: attach_file, prepare_task_upload, review_task_video.
~~~

---

## 4. Tool reference

| Tool | What it does |
|---|---|
| `workspace_overview` | Who you are, projects, tasks per status. Start here. |
| `list_projects` | Projects with task counts and progress. |
| `create_project` | New project: `name`, optional `description`, `color`. |
| `list_tasks` | Filter by `project`, `status`, `assignee`, text `q`. |
| `get_task` | One task with comments and attachments (and their reviews). |
| `create_task` | `project`, `title`, optional `description`, `status`, `priority`, `assigneeId`, `dueDate`. |
| `update_task` | Change any of those fields, including moving the task to another status. |
| `comment_task` | Add a comment as the API key's owner. |
| `attach_file` | Attach a file by `path` (local MCP), `url` or base64 `data`. |
| `prepare_task_upload` | One-time address (30 minutes, one file) plus a curl command. Run it where the file is: it goes straight to the task. |
| `review_task_video` | AI review of a video attachment. The result is saved on the attachment and posted as a task comment. |

Statuses: `todo`, `in_progress`, `review`, `done`. Priorities: `low`, `medium`, `high`, `urgent`.

The old video-generation tools (shorts, scripts, storyboards, jobs) are switched off. Set `BOOQ_GENERATE=1` on the MCP server and the backend to turn them back on.

### What a review looks like

```json
{
  "score": 62,
  "verdict": "revise",
  "summary": "Strong idea, but the first 3 seconds do not hook and text is small.",
  "strengths": ["Consistent character", "Clear ending"],
  "issues": [
    { "atSec": 0.2, "area": "hook", "severity": "high",
      "problem": "Opens on a slow title card.",
      "fix": "Start on the funniest moment and put the title after 2 seconds." },
    { "atSec": null, "area": "audio", "severity": "high",
      "problem": "The file has no audio track.", "fix": "Add a voice-over or music track." }
  ],
  "revisionBrief": "Re-cut so the first second shows the payoff…",
  "measured": { "seconds": 59, "width": 1080, "height": 1920, "hasAudio": false }
}
```

Areas: `hook`, `pacing`, `visual`, `audio`, `text`, `cta`, `format`, `brand`. Format, missing audio, very quiet audio and overlong videos are measured with ffprobe, not guessed.

## 5. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `401` / "Send Authorization: Bearer booq_…" | Missing or wrong key. Create a new one in Settings → API keys. |
| `booq 403` | The key's role is too low for that action, for example publishing. Do it in the app. |
| "No file at … on the machine running the booq MCP server" | You used `path` on the remote server. Use `prepare_task_upload`, setup C, or give a `url`. |
| `review_task_video`: "Reviewing a video needs a vision model" | Save a Claude key in Integrations, or sign a Hermes provider in (for example Codex). |
| Review is slow | It runs a vision model over 8 frames; allow up to a few minutes. |
| `Could not reach booq` | Wrong `BOOQ_API_URL`, or the backend is down. Check `https://api.booq.eac01.xyz/api/health`. |

Security: an API key acts for its workspace. Keep it out of chats and repos; revoke it in Settings → API keys if it leaks.
