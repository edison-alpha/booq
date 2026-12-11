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

export const SHORT_LENGTHS = [15, 30, 45, 60] as const;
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
  { id: "beat", label: "Satu beat script", cost: "~$0.03" },
  { id: "shot", label: "Satu shot", cost: "~$0.10" },
  { id: "shots", label: "Beberapa shot", cost: "proporsional" },
  { id: "voice", label: "Suara", cost: "~$0.15" },
  { id: "captions", label: "Caption", cost: "~$0.01" },
  { id: "thumbnail", label: "Thumbnail", cost: "~$0.04" },
  { id: "full", label: "Render ulang penuh", cost: "~$0.60" },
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

export const POST_STATUSES = ["scheduled", "published", "needs_approval", "failed", "canceled"] as const;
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
  kpis: { views: number; viewsDelta: string; followers: number; followersDelta: string; engagement: number; engagementDelta: string; published: number; publishedDelta: string };
  viewsSeries: { label: string; Bia: number; Bay: number; Lab: number }[];
  goal: { target: number; current: number; daysLeft: number };
  funnel: { label: string; value: number }[];
  retention: { second: number; pct: number }[];
  heatmap: number[][];
  topShorts: { id: string; title: string; platforms: Platform[]; views: number; engagement: number; comments: number }[];
  series: { name: string; shorts: number; views: number }[];
  hookHold: { label: string; pct: number }[];
  audience: { countries: { name: string; pct: number }[]; ages: { label: string; pct: number }[] };
  accounts: { id: string; platform: Platform; handle: string; followers: number; views: number; engagement: number; delta: string }[];
}

export interface AgentTool {
  name: string;
  detail: string;
}

export interface AgentIdea {
  title: string;
  series: string;
  added: boolean;
}

export interface AgentMessage {
  id: string;
  role: "user" | "agent";
  text: string;
  at: string;
  tools: AgentTool[];
  ideas: AgentIdea[];
  links: { label: string; href: string }[];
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

export const CHANNEL_STATUSES = ["Queued", "Researching", "Analyzed", "New posts", "Private"] as const;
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
}

export interface Integration {
  id: string;
  name: string;
  group: "AI models" | "Storage and workflow";
  description: string;
  enabled: boolean;
  note: string;
}

export const ROLES = ["Owner", "Admin", "Editor", "Reviewer"] as const;
export type Role = (typeof ROLES)[number];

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
  about?: string;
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
  kind: "Mentions" | "Jobs" | "Accounts";
  href: string;
}
