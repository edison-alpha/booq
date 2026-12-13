export const STAGES = [
  "Ideas",
  "Scripting",
  "Producing",
  "Needs revision",
  "Ready to post",
  "Scheduled",
  "Published",
] as const;
export type Stage = (typeof STAGES)[number];

export const PLATFORMS = ["TikTok", "Instagram", "YouTube", "Facebook", "Threads", "X"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const SHORT_LENGTHS = [15, 30, 45, 60, 90, 120, 180] as const;
export type ShortLength = (typeof SHORT_LENGTHS)[number];

export interface Short {
  views: number | null;
  engagement: number | null;
  duration: string | null;
  time: string | null;
  revisionNote: string | null;
  cover: string | null;
  tag: string | null;
  model: string | null;
  draftProgress: number | null;
  id: string;
  displayId: string;
  title: string;
  series: string | null;
  stage: Stage;
  platforms: Platform[];
  lengthSec: ShortLength;
  dueDate: string | null;
  scheduledAt: string | null;
  owners: string[];
  tags: string[];
  notes: string;
  commentCount: number;
  currentJobId: string | null;
  updatedAt: string;
}

export interface CreateShortInput {
  title: string;
  series?: string | null;
  stage?: Stage;
  platforms: Platform[];
  lengthSec: ShortLength;
  dueDate?: string | null;
  generateScript?: boolean;
}

export const JOB_STATUSES = [
  "queued",
  "running",
  "waiting_provider",
  "paused",
  "waiting_approval",
  "needs_revision",
  "failed",
  "canceled",
  "done",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const JOB_TYPES = [
  "create_video",
  "re_render",
  "voice_over",
  "captions",
  "thumbnail",
  "publish",
  "script_generate",
  "research",
  "inbox_sync",
  "export",
] as const;
export type JobType = (typeof JOB_TYPES)[number];

export interface Job {
  id: string;
  displayId: string;
  type: JobType;
  status: JobStatus;
  shortId: string | null;
  shortTitle: string | null;
  platforms: Platform[];
  currentStep: string | null;
  progress: number;
  revisionNo: number;
  costUsd: number;
  errorCode: string | null;
  errorDetail: string | null;
  requestedBy: "user" | "agent" | "automation" | "api";
  updatedAt: string;
}

export interface Page<T> {
  data: T[];
  nextCursor: string | null;
}

/** application/problem+json body returned by every non-2xx response. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  code: string;
}

export interface Me {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export type StepStatus = "done" | "running" | "failed" | "waiting" | "pending";

export interface JobStep {
  name: string;
  status: StepStatus;
  detail: string;
  duration: string | null;
}

export interface JobRevision {
  id: string;
  version: string;
  instruction: string;
  author: string;
  at: string;
  status: "Original" | "Applied" | "Pending";
}

export interface LogLine {
  at: string;
  text: string;
}

export interface JobDetail extends Job {
  owner: string;
  createdAt: string;
  shotCount: number;
  currentShot: number;
  steps: JobStep[];
  revisions: JobRevision[];
  log: LogLine[];
}

export const REVISION_SCOPES = [
  { id: "hook", label: "Hook line", cost: "~$0.02" },
  { id: "beat", label: "One script beat", cost: "~$0.03" },
  { id: "shot", label: "One shot", cost: "~$0.10" },
  { id: "shots", label: "Several shots", cost: "proportional" },
  { id: "voice", label: "Voice", cost: "~$0.15" },
  { id: "captions", label: "Caption", cost: "~$0.01" },
  { id: "thumbnail", label: "Thumbnail", cost: "~$0.04" },
  { id: "full", label: "Full re-render", cost: "~$0.60" },
] as const;
export type RevisionScope = (typeof REVISION_SCOPES)[number]["id"];

export interface CreateRevisionInput {
  scope: RevisionScope;
  instruction: string;
}

export interface ScriptBeat {
  kind: "Hook" | "Beat" | "CTA";
  at: string;
  text: string;
}

export const POST_STATUSES = [
  "scheduled",
  "published",
  "needs_approval",
  "failed",
  "canceled",
] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export interface Post {
  id: string;
  shortId: string | null;
  platform: Platform;
  title: string;
  scheduledAt: string;
  status: PostStatus;
  note: string;
}

export interface ShortDetail extends Short {
  job: Job | null;
  script: ScriptBeat[];
  posts: Post[];
  activity: LogLine[];
  views: number | null;
  engagement: number | null;
}

export const ACCOUNT_STATUSES = ["Connected", "Limited", "Expired", "Connecting"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export interface Account {
  id: string;
  platform: Platform;
  handle: string;
  status: AccountStatus;
  followers: number;
  followersDelta: string;
  lastSync: string;
  views30d: number;
  engagement: number;
}

export interface CreatePostsInput {
  shortId: string;
  accountIds: string[];
  captions: Partial<Record<Platform, string>>;
  when: "now" | "schedule" | "queue";
  scheduledAt?: string;
  youtubeTitle?: string;
  labelAi: boolean;
}

export interface UpdatePostInput {
  scheduledAt?: string;
  status?: PostStatus;
}

export const RANGES = ["7d", "30d", "90d", "year"] as const;
export type Range = (typeof RANGES)[number];

export interface Analytics {
  range: Range;
  kpis: {
    views: number;
    viewsDelta: string;
    followers: number;
    followersDelta: string;
    engagement: number;
    engagementDelta: string;
    published: number;
    publishedDelta: string;
  };
  viewsSeries: { label: string; views: number }[];
  goal: { target: number; current: number; daysLeft: number };
  funnel: { label: string; value: number }[];
  retention: { second: number; pct: number }[];
  heatmap: number[][];
  topShorts: {
    id: string;
    title: string;
    platforms: Platform[];
    views: number;
    engagement: number;
    comments: number;
  }[];
  series: { name: string; shorts: number; views: number }[];
  hookHold: { label: string; pct: number }[];
  audience: { countries: { name: string; pct: number }[]; ages: { label: string; pct: number }[] };
  accounts: {
    id: string;
    platform: Platform;
    handle: string;
    followers: number;
    views: number;
    engagement: number;
    delta: string;
  }[];
}

export interface AgentTool {
  name: string;
  detail: string;
}

export interface AgentIdea {
  title: string;
  series: string;
  added: boolean;
  /** The agreed concept: hook, angle, audience, key beats and what the reference pictures show. */
  notes?: string;
  /** Pictures from the chat that become references of the short when the idea is added. */
  assetIds?: string[];
}

export interface AgentMessage {
  id: string;
  role: "user" | "agent";
  text: string;
  at: string;
  tools: AgentTool[];
  ideas: AgentIdea[];
  links: { label: string; href: string }[];
  /** Pictures the user attached, as asset ids. */
  attachments?: string[];
  /** Seconds the agent spent before answering. */
  thoughtSec?: number;
  storyboards?: { title: string; scenes: number; seconds: number }[];
}

export interface AgentTask {
  id: string;
  title: string;
  detail: string;
  platform: Platform;
  done: boolean;
}

export interface AgentState {
  messages: AgentMessage[];
  tasks: AgentTask[];
}

export const INBOX_TAGS = ["Question", "Idea", "Brand deal", "Praise", "Needs a human"] as const;
export type InboxTag = (typeof INBOX_TAGS)[number];

export interface InboxMessage {
  id: string;
  username: string;
  platform: Platform;
  kind: "Comment" | "DM";
  tag: InboxTag;
  text: string;
  at: string;
  unread: boolean;
  done: boolean;
  onShort: string | null;
  suggestedReply: string;
  reply: string | null;
}

export const CHANNEL_STATUSES = [
  "Queued",
  "Researching",
  "Analyzed",
  "New posts",
  "Private",
] as const;
export type ChannelStatus = (typeof CHANNEL_STATUSES)[number];

export interface Channel {
  id: string;
  handle: string;
  platform: Platform;
  niche: string;
  followers: string;
  avgViews: string;
  cadence: string;
  format: string;
  status: ChannelStatus;
  progress: number;
  analyzedAt: string | null;
}

export interface ChannelReport extends Channel {
  topPosts: { title: string; views: string; hook: string }[];
  patterns: { label: string; pct: number }[];
  bestTimes: string[];
  ideas: string[];
}

export const ASSET_KINDS = ["Video", "3D set", "Audio", "Image", "Brand"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export interface Asset {
  id: string;
  name: string;
  kind: AssetKind;
  size: string;
  meta: string;
  duration: string | null;
  folder: string;
  createdAt: string;
  usedIn: string[];
  mime?: string | null;
  /** A signed address that streams the stored file for about an hour. Null when no file is stored. */
  url?: string | null;
}

export interface Integration {
  id: string;
  name: string;
  group: "AI models" | "Storage and workflow" | "Social publishing";
  description: string;
  enabled: boolean;
  note: string;
  /** How it is connected from the app: with an API key, a service URL, Hermes accounts, or not yet possible. */
  connect: "api_key" | "service_url" | "hermes" | "google" | "none";
}

export interface HermesAccount {
  index: number;
  label: string;
  type: "oauth" | "api_key";
  /** Set when the provider rejected this credential, so the page can say so. */
  problem?: string;
}

export interface HermesProvider {
  id: string;
  name: string;
  kind: "oauth" | "api_key" | "endpoint";
  /** A caution shown on the provider card, for providers that are not officially supported. */
  warning?: string;
  accounts: HermesAccount[];
}

export interface AgentModel {
  provider: "claude" | "hermes";
  id: string;
  label: string;
}

export interface AgentModels {
  models: AgentModel[];
  /** Why the list is empty, when it is. */
  note: string | null;
}

export interface HermesStatus {
  gateway: "online" | "offline" | "not_configured";
  provider: string | null;
  model: string | null;
  /** The custom endpoint the agent talks to, when it uses one. The key is never returned. */
  baseUrl: string | null;
  providers: HermesProvider[];
}

/** Statuses are set per project. A task stores the key of one of them. */
export type TaskStatus = string;
/** ClickUp-style groups. "done" and "complete" both count as finished work. */
export const STATUS_GROUPS = ["backlog", "active", "done", "complete"] as const;
export type StatusGroup = (typeof STATUS_GROUPS)[number];
export interface TaskStatusDef {
  id: string;
  key: string;
  name: string;
  color: string;
  /** Icon key such as "half" or "check". Empty means the default for the group. */
  icon: string;
  group: StatusGroup;
  position: number;
}
/** A top-level area of the workspace that holds folders, lists (projects) and docs. */
export interface Space {
  id: string;
  name: string;
  color: string;
  /** An icon name from the app's set. Empty means the first letter of the name. */
  icon: string;
  position: number;
}
export interface Folder {
  id: string;
  spaceId: string;
  name: string;
  position: number;
}
export interface ProjectDoc {
  id: string;
  /** Set when the doc lives inside a list. Docs can also sit in a space or a folder. */
  projectId: string | null;
  spaceId: string | null;
  folderId: string | null;
  title: string;
  body: string;
  author: string;
  createdAt: string;
  updatedAt: string;
}
export const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface Project {
  id: string;
  displayId: string;
  name: string;
  description: string;
  color: string;
  status: "active" | "archived";
  tasks: number;
  done: number;
  statuses: TaskStatusDef[];
  spaceId: string | null;
  folderId: string | null;
  /** An icon name from the app's set. Empty means a coloured dot. */
  icon: string;
  createdAt: string;
}

/** A file attached to one of a project's tasks. */
export interface ProjectFile {
  assetId: string;
  name: string;
  kind: string;
  sizeLabel: string;
  mime: string | null;
  url: string | null;
  taskId: string;
  taskTitle: string;
  taskDisplayId: string;
  addedAt: string;
}

export interface TaskAssignee {
  id: string;
  name: string;
}

/** Where a task's content is going or has gone: planned, or published (with an optional link). */
export interface TaskPublication {
  platform: Platform;
  state: "planned" | "published";
  url: string;
  /** When it went live. Null while planned. */
  at: string | null;
}

export interface Task {
  id: string;
  displayId: string;
  projectId: string;
  projectName: string;
  projectDisplayId: string;
  title: string;
  description: string;
  status: TaskStatus;
  statusName: string;
  statusColor: string;
  statusIcon: string;
  statusGroup: StatusGroup;
  priority: TaskPriority;
  /** The first assignee, kept for older clients. */
  assigneeId: string | null;
  assigneeName: string | null;
  assignees: TaskAssignee[];
  dueDate: string | null;
  /** Tags: free words that cut across projects. */
  labels: string[];
  /** One topic groups related tasks, for example a series. Empty for none. */
  topic: string;
  publications: TaskPublication[];
  position: number;
  attachments: number;
  /** The first stored files, for thumbnails on cards. The full list is on the task detail. */
  files: TaskFile[];
  comments: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface TaskFile {
  assetId: string;
  name: string;
  kind: string;
  mime: string | null;
  sizeLabel: string;
  url: string;
}

export interface TaskComment {
  id: string;
  author: string;
  body: string;
  at: string;
}

export interface TaskAttachment {
  assetId: string;
  name: string;
  kind: string;
  sizeLabel: string;
  mime: string | null;
  duration: string | null;
  addedAt: string;
  /** The file itself is stored in booq, so it can be opened and, for video, reviewed. */
  stored: boolean;
  /** A signed address that streams the file for about an hour. */
  url: string | null;
  /** The latest AI review of this video, when there is one. */
  review: VideoReview | null;
}

export interface TaskDetail extends Task {
  commentList: TaskComment[];
  attachmentList: TaskAttachment[];
}

export const REVIEW_AREAS = [
  "hook",
  "pacing",
  "visual",
  "audio",
  "text",
  "cta",
  "format",
  "brand",
] as const;

/** What booq's AI found wrong with a finished video, written so another AI can act on it. */
export interface VideoReview {
  id?: string;
  score: number;
  verdict: "ready" | "revise";
  summary: string;
  strengths: string[];
  issues: {
    atSec: number | null;
    area: (typeof REVIEW_AREAS)[number];
    severity: "high" | "medium" | "low";
    problem: string;
    fix: string;
  }[];
  /** One paragraph to hand to the AI that makes version 2. */
  revisionBrief: string;
  measured: { seconds: number; width: number; height: number; hasAudio: boolean };
  at?: string;
}

export const DOC_KINDS = ["prd", "brand_assets", "brand_kit"] as const;
export type DocKind = (typeof DOC_KINDS)[number];

/** A document the workspace's AI reads before it writes: a PRD, brand assets notes, or a brand kit. */
export interface WorkspaceDoc {
  id: string;
  kind: DocKind;
  name: string;
  source: "md" | "pdf";
  /** Characters of text the AI can read. */
  chars: number;
  createdAt: string;
}

export interface HermesSkill {
  name: string;
  description: string;
  category: string;
  /** Installed from a registry, so it can be removed. Built-in skills cannot. */
  removable: boolean;
}

export interface HermesSkillHit {
  name: string;
  identifier: string;
  description: string;
  source: string;
  trust: string;
}

export interface HermesLogin {
  id: string;
  provider: string;
  status: "pending" | "done" | "failed";
  url: string | null;
  code: string | null;
  needsCode: boolean;
  error: string | null;
}

export const ROLES = ["Owner", "Admin", "Editor", "Reviewer"] as const;
export type Role = (typeof ROLES)[number];

/** A comment a person wrote on a task, with where to find it. */
export interface MemberComment {
  id: string;
  body: string;
  at: string;
  taskId: string;
  taskDisplayId: string;
  taskTitle: string;
  projectDisplayId: string;
}

/** What one person is doing in the project tool: real counts, their open tasks and their latest comments. */
/** Numbers an AI (or anyone) reads off a social account and sends to booq. booq stores each reading and works out the growth. */
export const GROWTH_METRICS = [
  "followers",
  "following",
  "posts",
  "views",
  "likes",
  "comments",
  "shares",
] as const;
export type GrowthMetric = (typeof GROWTH_METRICS)[number];
export const GROWTH_RANGES = ["1h", "24h", "7d", "30d", "90d"] as const;
export type GrowthRange = (typeof GROWTH_RANGES)[number];

export interface GrowthChange {
  from: number;
  to: number;
  delta: number;
  /** Percent change, or null when it started from zero. */
  pct: number | null;
  /** The change spread over a day, from the time between the first and the last reading. */
  perDay: number;
}

export interface GrowthAccount {
  platform: Platform;
  handle: string;
  latest: Partial<Record<GrowthMetric, number>>;
  /** Only for a metric that has at least two readings in the range. */
  change: Partial<Record<GrowthMetric, GrowthChange>>;
  series: ({ at: string } & Partial<Record<GrowthMetric, number>>)[];
  readings: number;
  firstAt: string;
  lastAt: string;
}

export interface Growth {
  range: GrowthRange;
  /** Changes whenever a reading is added or removed, and once a minute, so a poller can ask only for what is new. */
  version: string;
  updatedAt: string | null;
  totals: Partial<Record<GrowthMetric, { value: number; delta: number | null }>>;
  insights: string[];
  accounts: GrowthAccount[];
}

/** Something scheduled in booq's own calendar. A reminder reaches the notifications `remindMin` minutes before it starts. */
export interface CalendarEvent {
  id: string;
  title: string;
  detail: string;
  /** ISO instants. */
  startsAt: string;
  endsAt: string;
  /** The start as people in the workspace's timezone read it, for example "Mon, 14 Dec, 09:00". */
  startsLocal: string;
  remindMin: number | null;
  taskId: string | null;
  taskDisplayId: string | null;
  projectDisplayId: string | null;
  createdByName: string | null;
  /** True once it has been copied to the connected Google Calendar. */
  onGoogle: boolean;
}

export interface MemberActivity {
  openTasks: number;
  doneThisMonth: number;
  comments: number;
  tasks: Task[];
  recentComments: MemberComment[];
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: Role;
  workspaces: string[];
  twoFactor: "on" | "off" | "pending";
  lastActive: string;
}

export interface Workspace {
  id: string;
  name: string;
  shorts: number;
  accounts: number;
  members: number;
  brandVoice: string;
  postingTimes: string[];
  dailyBudgetUsd: number;
  monthlyBudgetUsd: number;
  spentMonthUsd: number;
  /** Hermes skills every AI task in this workspace loads, so the writing stays consistent. */
  skills: string[];
  /** How pictures and video look in this workspace: characters, colours, mood. Used for storyboards, picture prompts and the video director. */
  visualStyle: string;
  about?: string;
  /** Icon key and tile colour of the workspace in the sidebar. An empty icon shows the first letter. */
  icon: string;
  color: string;
  language?: "Indonesian" | "English" | "Both";
  timezone?: string;
}

export interface ApiKey {
  id: string;
  name: string;
  createdAt: string;
  lastUsed: string;
}

export interface Prefs {
  notifyFail: boolean;
  notifyReady: boolean;
  notifyBudget: boolean;
  weeklyDigest: boolean;
  agentAskPost: boolean;
  agentAskSpend: boolean;
  agentRead: boolean;
  agentReply: boolean;
  gcalCreate: boolean;
  gcalMove: boolean;
  gcalBlock: boolean;
  require2fa?: boolean;
}

export interface Notification {
  id: string;
  title: string;
  detail: string;
  at: string;
  unread: boolean;
  kind: "Mentions" | "Jobs" | "Accounts" | "Tasks" | "Events";
  href: string;
}

/* ---------- studio: storyboard, references, audio, produce ---------- */

export const REVIEW_STATUSES = ["draft", "in_review", "approved"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const CAMERAS = ["Close-up", "Medium", "Wide", "Overhead", "Pan", "Tilt"] as const;
export type Camera = (typeof CAMERAS)[number];

export interface StoryboardPanel {
  id: string;
  beat: ScriptBeat["kind"];
  narration: string;
  visual: string;
  camera: Camera;
  durationMs: number;
  overlayText: string;
  locked: boolean;
  /** A picture of this panel, made before rendering so it can be checked and adjusted. */
  keyframeAssetId?: string | null;
}

export interface ReviewNote {
  by: string;
  at: string;
  text: string;
}

export interface Storyboard {
  shortId: string;
  /** 0 means no storyboard has been generated yet. */
  version: number;
  status: ReviewStatus;
  panels: StoryboardPanel[];
  notes: ReviewNote[];
  updatedAt: string;
}

export const REFERENCE_KINDS = ["link", "asset", "note"] as const;
export type ReferenceKind = (typeof REFERENCE_KINDS)[number];

export interface Reference {
  id: string;
  shortId: string;
  kind: ReferenceKind;
  title: string;
  url: string | null;
  assetId: string | null;
  note: string;
  panelIds: string[];
  createdAt: string;
}

export interface CreateReferenceInput {
  kind: ReferenceKind;
  title: string;
  url?: string;
  assetId?: string;
  note?: string;
}

export const VOICE_PROVIDERS = ["elevenlabs", "free"] as const;
export type VoiceProvider = (typeof VOICE_PROVIDERS)[number];

export const AUDIO_LANGUAGES = ["Indonesian", "English", "Japanese", "Spanish"] as const;
export type AudioLanguage = (typeof AUDIO_LANGUAGES)[number];

export interface Voice {
  id: string;
  name: string;
  provider: VoiceProvider;
  style: string;
  languages: AudioLanguage[];
}

export type SfxStatus = "idea" | "generating" | "ready" | "failed";

export interface SfxCue {
  id: string;
  label: string;
  prompt: string;
  atMs: number;
  panelId: string | null;
  status: SfxStatus;
  assetId: string | null;
  error: string | null;
}

export interface AudioPlan {
  shortId: string;
  provider: VoiceProvider;
  voiceId: string | null;
  language: AudioLanguage;
  dub: { enabled: boolean; language: AudioLanguage; provider: VoiceProvider };
  sfx: SfxCue[];
  /** The saved narration track. `current` is false when the script or voice changed after it was made. */
  voiceover: { assetId: string; duration: string | null; current: boolean } | null;
  updatedAt: string;
}

export interface UpdateAudioInput {
  provider?: VoiceProvider;
  voiceId?: string | null;
  language?: AudioLanguage;
  dub?: Partial<AudioPlan["dub"]>;
}

export interface CreateSfxInput {
  label: string;
  prompt: string;
  atMs: number;
  panelId: string | null;
}

export const VIDEO_ENGINES = [
  {
    id: "slides",
    name: "Built-in slideshow",
    hint: "Draws each storyboard panel as a title card. Needs no account, so it always renders.",
  },
  {
    id: "images",
    name: "AI images",
    hint: "One image per panel from the model you connected to Hermes, slowly zoomed. The endpoint must offer image generation.",
  },
  {
    id: "director",
    name: "AI director",
    hint: "Your connected model plans the camera move, cut and text for every panel, then the server renders it. Needs no extra software.",
  },
  {
    id: "remotion",
    name: "Remotion",
    hint: "The model directs, Remotion renders animated React scenes. Needs Remotion installed on a render machine (see booq-render/README.md).",
  },
  {
    id: "blender",
    name: "Blender",
    hint: "The model directs, Blender renders 3D camera moves over your pictures. Needs Blender installed on a render machine (see booq-render/README.md).",
  },
  {
    id: "kling",
    name: "Kling",
    hint: "Needs a fal.ai key. Aimed at keeping one character the same across shots.",
  },
  {
    id: "veo",
    name: "Veo",
    hint: "Needs a fal.ai key. Lets you fix the first and last frame of a shot. Its built-in audio is muted.",
  },
  {
    id: "seedance",
    name: "Seedance",
    hint: "Needs a fal.ai key. Takes many reference images in one shot.",
  },
] as const;
export type VideoEngine = (typeof VIDEO_ENGINES)[number]["id"];

export interface ProducePlan {
  shortId: string;
  engine: VideoEngine;
  /** The image model name, used by the AI images engine. */
  imageModel: string;
}
