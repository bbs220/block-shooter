export type ChatChannel = "team" | "match";

export type ChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  channel: ChatChannel;
  timestamp: number;
};

export type ReportReason = "cheating" | "harassment" | "spam" | "other";

export const CHAT_LIMITS = {
  MAX_LENGTH: 160,
  HISTORY_SIZE: 30,
} as const;

const BLOCKED_WORDS = ["badword", "slur", "idiot", "stupid"];

// sanitize and clamp player chat messages before broadcast
export function filterChatMessage(raw: string): string {
  let cleaned = raw.trim().slice(0, CHAT_LIMITS.MAX_LENGTH);
  for (const word of BLOCKED_WORDS) {
    const pattern = new RegExp(`\\b${word}\\b`, "gi");
    cleaned = cleaned.replace(pattern, "***");
  }
  return cleaned;
}
