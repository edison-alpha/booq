export const LOGO: Record<string, string> = {
  claude: "Claude",
  elevenlabs: "ElevenLabs",
  openai: "OpenAI",
  gemini: "Gemini",
  hermes: "MCP",
  freetts: "ElevenLabs",
  googledrive: "GoogleDrive",
  notion: "Notion",
  slack: "Slack",
  zapier: "Zapier",
  canva: "Canva",
  mcp: "MCP",
  googlecalendar: "GoogleCalendar",
  youtube: "YouTube",
  ayrshare: "Threads",
  fal: "MCP",
};

export const GROUPS = [
  "Social accounts",
  "Social publishing",
  "AI models",
  "Storage and workflow",
] as const;

export const TABS = ["All", "Connected", "Not connected"] as const;

export const PANEL_TABS = ["Permissions", "Settings", "Logs"] as const;
