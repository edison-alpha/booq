import { API_BASE } from "@/lib/api/client";

export const MCP_URL = "https://mcp.booq.eac01.xyz/mcp";
export const API_URL = `${API_BASE}/api`;

export const REMOTE_CLI = `claude mcp add --transport http booq ${MCP_URL} --header "Authorization: Bearer booq_YOUR_KEY"`;

export const REMOTE_JSON = JSON.stringify(
  {
    mcpServers: {
      booq: {
        type: "http",
        url: MCP_URL,
        headers: { Authorization: "Bearer booq_YOUR_KEY" },
      },
    },
  },
  null,
  2,
);

export const LOCAL_CLI = `claude mcp add booq -e BOOQ_API_URL=${API_URL} -e BOOQ_API_KEY=booq_YOUR_KEY -- bun /ABSOLUTE/PATH/TO/booq-mcp/src/index.ts`;

export const LOCAL_JSON = JSON.stringify(
  {
    mcpServers: {
      booq: {
        command: "bun",
        args: ["/ABSOLUTE/PATH/TO/booq-mcp/src/index.ts"],
        env: { BOOQ_API_URL: API_URL, BOOQ_API_KEY: "booq_YOUR_KEY" },
      },
    },
  },
  null,
  2,
);

export const AI_PROMPT = `You are connected to booq through MCP. booq is a short-video CRM for TikTok, Reels and YouTube Shorts. The tools read and change the real pipeline of one workspace.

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
Video: upload_video, review_video.`;

export const TOOLS: [string, string][] = [
  ["booq_overview", "Who you are, shorts per stage, jobs per status. Start here."],
  ["list_shorts / get_short", "Browse the pipeline, or read one short in full."],
  ["get_script / get_storyboard", "The latest script beats or storyboard panels."],
  ["list_jobs / get_job", "Background work and its steps."],
  ["calendar / analytics", "Scheduled posts and performance numbers."],
  ["create_short / update_short", "Add a short or change its title, stage, platforms and notes."],
  [
    "write_script / generate_script",
    "Save beats you wrote, or have booq's AI write them from the workspace documents and style.",
  ],
  ["generate_storyboard / save_storyboard / regenerate_panel", "Plan, save or re-plan panels."],
  [
    "create_job",
    "create_video, re_render, voice_over, captions, thumbnail, script_generate, research, export.",
  ],
  [
    "request_revision / retry_job / cancel_job",
    "Ask for changes to a job, retry a failed one, or cancel one.",
  ],
  [
    "upload_video",
    "Put a finished mp4, mov or webm into booq as a ready-to-post short. Pass shortId to replace the video of an existing short.",
  ],
  [
    "review_video / get_review",
    "AI review of the final video: score, issues with time and fix, and a brief for version 2.",
  ],
];

export const TROUBLE: [string, string][] = [
  [
    '401, or "Send Authorization: Bearer booq_…"',
    "The key is missing, wrong or revoked. Create a new one in Settings, API keys.",
  ],
  [
    "403",
    "The key's role is too low for that action, for example publishing. Do that step in the app.",
  ],
  [
    '"No file at … on the machine running the booq MCP server"',
    "You used path on the remote server, which cannot read your disk. Use the local setup, or give a url.",
  ],
  [
    '"Reviewing a video needs a vision model"',
    "Save a Claude key under Integrations, or sign a Hermes provider in, for example Codex.",
  ],
  ['"This short has no final video yet"', "Upload a video or finish a render first, then review."],
  ['"Could not reach booq"', "Wrong BOOQ_API_URL, or the backend is down."],
];
