# booq MCP: how to connect an AI

booq is a short-video CRM. Its MCP server lets an AI read the pipeline, write scripts and storyboards, start renders, **upload finished videos**, and ask booq for a **review of what is weak** so it can revise.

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
3. A key belongs to **one workspace**. To keep an agent's uploads apart from your studio, create a workspace such as "Uploads" first and make the key inside it.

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

**Which one?** Use A or B for everything except uploading a file that only exists on your machine. A remote server cannot read your disk, so `upload_video` there needs a `url`. Use C when the video is a local file.

### Check it works

Ask the AI: *"Call booq_overview."* It should answer with your name and pipeline counts. A `401` means the key is wrong or revoked.

---

## 3. Paste this to your AI

Copy everything in the box and give it to the AI after the connection is set up.

~~~text
You are connected to booq through MCP. booq is a short-video CRM for TikTok, Reels and YouTube Shorts. The tools read and change the real pipeline of one workspace.

Rules
- Ground every claim in tool results. Never invent shorts, numbers, dates or ids.
- Start with booq_overview. Refer to shorts by display id (S-101) or internal id; jobs by JOB-12 or internal id.
- You cannot publish, approve a storyboard or spend money. Tell the user when that is the next step and stop.
- If a tool returns an error, show the error text to the user and fix the cause. Do not retry blindly.

Make a video inside booq
1. create_short (title, lengthSec, platforms)
2. write_script (you write the beats) or generate_script (booq's AI writes them). The first beat must be a Hook.
3. generate_storyboard, then ask the user to approve it in the booq app.
4. create_job with type create_video, then poll get_job until it is done.

Upload a video you made yourself
1. upload_video with path (a local file, only when this MCP runs locally) or url (a direct link), plus title, caption, platforms.
   It becomes a short in "Ready to post" with the file as its final video. Supported: mp4, mov, webm, up to 200 MB.
2. review_video (id of that short). booq's AI inspects the video and returns:
   score, verdict (ready or revise), issues[] each with atSec, area, severity, problem, fix, and a revisionBrief.
3. If verdict is "revise": remake the video following the issues, highest severity first, using revisionBrief as your brief.
4. upload_video again with the same shortId. That replaces the final video and moves the short back to "Ready to post".
5. review_video again. Stop when verdict is "ready" or after 3 rounds, then tell the user what is left.

Be honest about reviews: booq reviews still frames plus measured facts (size, length, loudness). It cannot judge audio content or motion, and says so. Do not claim a video is good only because the score is high; report the remaining issues.

Tools
Read: booq_overview, list_shorts, get_short, get_script, get_storyboard, list_jobs, get_job, calendar, analytics, get_review.
Change: create_short, update_short, write_script, generate_script, rewrite_script_beat, generate_storyboard, save_storyboard, regenerate_panel, create_job, request_revision, retry_job, cancel_job.
Video: upload_video, review_video.
~~~

---

## 4. Tool reference

| Tool | What it does |
|---|---|
| `booq_overview` | Who you are, shorts per stage, jobs per status. Start here. |
| `list_shorts` | Shorts, newest first. Filter by `stage` or title `search`. |
| `get_short` | One short: stage, notes, current job, latest script, posts. |
| `get_script` / `get_storyboard` | The latest script beats / storyboard panels. |
| `list_jobs` / `get_job` | Background work and its steps. |
| `calendar` | Scheduled posts. |
| `analytics` | Performance numbers (empty until accounts are connected). |
| `create_short` | New short. Optionally let booq's AI write the script. |
| `update_short` | Change title, stage, platforms, notes, due date. |
| `write_script` | Save beats you wrote. First beat must be a Hook. |
| `generate_script` | booq's AI writes the script (uses the workspace PRD, brand kit and style). |
| `rewrite_script_beat` | Rewrite one beat with an instruction. |
| `generate_storyboard` / `save_storyboard` / `regenerate_panel` | Plan, save or re-plan panels. |
| `create_job` | `create_video`, `re_render`, `voice_over`, `captions`, `thumbnail`, `script_generate`, `research`, `export`. |
| `request_revision` | Ask for changes to a job. Scope: `hook`, `beat`, `shot`, `full`. |
| `retry_job` / `cancel_job` | Retry a failed job / cancel one. |
| `upload_video` | Put a finished video into booq. Params: `path` or `url`, `title`, `caption`, `platforms`, `series`, `shortId` (new version of an existing short). |
| `review_video` | AI review of a short's final video. Moves the short to "Needs revision" when it says revise. |
| `get_review` | The latest review without running a new one. |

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
| "No file at … on the machine running the booq MCP server" | You used `path` on the remote server. Use setup C, or give a `url`. |
| `upload_video`: "Upload an .mp4, .mov or .webm video" | Other formats are rejected. Convert first. |
| `review_video`: "Reviewing a video needs a vision model" | Save a Claude key in Integrations, or sign a Hermes provider in (for example Codex). |
| `review_video`: "no final video yet" | Upload one or finish a render first. |
| Review is slow | It runs a vision model over 8 frames; allow up to a few minutes. |
| `Could not reach booq` | Wrong `BOOQ_API_URL`, or the backend is down. Check `https://api.booq.eac01.xyz/api/health`. |

Security: an API key acts for its workspace. Keep it out of chats and repos; revoke it in Settings → API keys if it leaks.
