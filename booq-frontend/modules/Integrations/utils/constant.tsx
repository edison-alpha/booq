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
};

export const GROUPS = ["Social accounts", "AI models", "Storage and workflow"] as const;

export const TABS = ["All", "Connected", "Not connected"] as const;

export const PANEL_TABS = ["Permissions", "Settings", "Logs"] as const;
