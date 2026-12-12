import { API_BASE } from "@/lib/api/client";

export const MCP_URL = "https://mcp.booq.eac01.xyz/mcp";
export const API_URL = `${API_BASE}/api`;

export const CONNECTOR_URL = `${MCP_URL}?key=booq_YOUR_KEY`;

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

export const AI_PROMPT = `You are connected to booq through MCP. booq is a project-management tool: projects hold tasks, tasks hold comments and attached files, and booq's AI can review an attached video. The tools read and change the real data of one workspace.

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
Files: attach_file, prepare_task_upload, review_task_video.`;

export const TOOLS: [string, string][] = [
  ["workspace_overview", "Who you are, projects, and tasks per status. Start here."],
  ["list_projects / create_project", "Browse projects with progress, or add one."],
  [
    "list_tasks / get_task",
    "Filter tasks by project, status, assignee or text. get_task returns comments and attachments.",
  ],
  [
    "create_task / update_task",
    "Add a task, or change its title, description, status, priority, assignee and due date.",
  ],
  ["comment_task", "Leave a comment for the team on a task."],
  [
    "attach_file",
    "Attach a file to a task from a path (local setup only), a url or small base64 data.",
  ],
  [
    "prepare_task_upload",
    "A one-time curl command that sends a large file straight from your machine to the task.",
  ],
  [
    "review_task_video",
    "AI review of a video attached to a task: score, issues with time and fix, and a brief for the next version.",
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
    "You used path on the remote server, which cannot read your disk. Call prepare_task_upload and run the curl command it returns, or use the local setup.",
  ],
  [
    '"Reviewing a video needs a vision model"',
    "Save a Claude key under Integrations, or sign a Hermes provider in, for example Codex.",
  ],
  ['"Could not reach booq"', "Wrong BOOQ_API_URL, or the backend is down."],
];
