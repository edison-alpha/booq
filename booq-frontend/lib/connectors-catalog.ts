/** Connector catalog shown in the Connectors modal. Mock data: nothing here talks to a real service. */
export const CONNECTOR_CATS = [
  "All",
  "Social",
  "AI and video",
  "Files and docs",
  "Messages",
  "Calendar and tasks",
  "Sales and payments",
  "Developer",
] as const;
export type ConnectorCat = Exclude<(typeof CONNECTOR_CATS)[number], "All">;

export interface Connector {
  id: string;
  name: string;
  description: string;
  cat: ConnectorCat;
  /** A kit bundles several skills and shows its member logos. */
  kit?: { skills: number; logos: string[]; more: number };
  custom?: boolean;
}

const c = (
  id: string,
  name: string,
  description: string,
  cat: ConnectorCat,
  kit?: Connector["kit"],
): Connector => ({ id, name, description, cat, kit });

export const CONNECTORS: Connector[] = [
  c(
    "GoogleDrive",
    "Google Drive",
    "Search, read and upload files for your shorts",
    "Files and docs",
  ),
  c("pk-content", "Content kit", "Hooks, scripts and captions for every series", "AI and video", {
    skills: 12,
    logos: ["Claude", "ElevenLabs", "Canva"],
    more: 4,
  }),
  c("TikTok", "TikTok", "Post shorts, read comments and views", "Social"),
  c("pk-social", "Social scheduler", "Plan, post and reply on every platform", "Social", {
    skills: 9,
    logos: ["Instagram", "YouTube", "Threads"],
    more: 3,
  }),
  c("Canva", "Canva", "Make thumbnails and covers from your brand kit", "AI and video"),
  c("Slack", "Slack", "Send approvals and render updates to your team", "Messages"),
  c("Gmail", "Gmail", "Draft replies to brand deals and summarize threads", "Messages"),
  c(
    "GoogleCalendar",
    "Google Calendar",
    "Sync your posting schedule with your calendar",
    "Calendar and tasks",
  ),
  c("pk-video", "Video kit", "Render, voice and caption shorts in one step", "AI and video", {
    skills: 7,
    logos: ["Runway", "Veo", "Kling"],
    more: 2,
  }),
  c("GoogleSheets", "Google Sheets", "Read and update content plans and reports", "Files and docs"),
  c("Notion", "Notion", "Search and update your content wiki", "Files and docs"),
  c("GoogleDocs", "Google Docs", "Edit and comment on scripts", "Files and docs"),
  c("Instagram", "Instagram", "Post Reels and read comments", "Social"),
  c("YouTube", "YouTube", "Upload Shorts and read analytics", "Social"),
  c("ElevenLabs", "ElevenLabs", "Voice-overs in many voices and languages", "AI and video"),
  c("Figma", "Figma", "Pull frames and brand assets into shorts", "AI and video"),
  c("X", "X", "Post clips and read replies", "Social"),
  c("Threads", "Threads", "Post and reply on Threads", "Social"),
  c("Facebook", "Facebook", "Post Reels to your pages", "Social"),
  c("Dropbox", "Dropbox", "Find and share raw footage", "Files and docs"),
  c("Airtable", "Airtable", "Track briefs and sponsors in a base", "Files and docs"),
  c("WhatsApp", "WhatsApp", "Send drafts for a quick yes from clients", "Messages"),
  c("Discord", "Discord", "Share new shorts with your community", "Messages"),
  c("Linear", "Linear", "Turn revision notes into issues", "Calendar and tasks"),
  c("HubSpot", "HubSpot", "Track brand deals and contacts", "Sales and payments"),
  c("Stripe", "Stripe", "See payouts and invoices for sponsored posts", "Sales and payments"),
  c("Shopify", "Shopify", "Tag products in your shorts", "Sales and payments"),
  c("Runway", "Runway", "Generate b-roll from a prompt", "AI and video"),
  c("Veo", "Veo", "Generate video shots from text", "AI and video"),
  c("Kling", "Kling", "Generate motion shots from images", "AI and video"),
  c("OpenAI", "OpenAI", "Use GPT models in the agent", "AI and video"),
  c("Gemini", "Gemini", "Use Gemini models in the agent", "AI and video"),
  c("Zapier", "Zapier", "Connect booq to thousands of apps", "Developer"),
  c("Supabase", "Supabase", "Read and write your own data", "Developer"),
  c("Webhook", "Webhook", "Send events to your own server", "Developer"),
  c("GitHub", "GitHub", "Read and update your repos", "Developer"),
];

export const CSTART = ["GoogleDrive", "pk-content", "TikTok", "pk-social", "Canva", "Slack"];
export const CMOST = [
  "Gmail",
  "GoogleCalendar",
  "pk-video",
  "GoogleSheets",
  "Notion",
  "GoogleDocs",
  "Instagram",
  "YouTube",
  "ElevenLabs",
];
export const CSTRIP = [
  "Canva",
  "ElevenLabs",
  "pk-content",
  "Runway",
  "Notion",
  "Figma",
  "Stripe",
  "Airtable",
  "pk-video",
  "Shopify",
  "Zapier",
  "Dropbox",
  "Veo",
  "HubSpot",
  "pk-social",
  "Kling",
];
export const CONNECTORS_DEFAULT_ON = ["TikTok", "Instagram", "YouTube", "ElevenLabs", "pk-content"];
