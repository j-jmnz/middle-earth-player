// The shapes the room server hands the account server for chat (rooms/types.ts, `ChatReportOut`; src/campaign/online/protocol/chat.ts, `BanNotice`). The account server imports nothing from src/, so they are written
// twice, and scripts/rooms/contract.test.ts holds them equal.
export const REPORT_REASONS = ["abuse", "hate", "threat", "privacy", "spam", "minor", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** A ban as the banned player reads it. */
export interface BanNotice {
  scope: "chat" | "play";
  reason: ReportReason;
  text: string;
  until: number | null;
}

export interface ChatReportOut {
  room: string;
  reporter: { publicId: string; displayName: string };
  reported: { publicId: string; displayName: string };
  reason: ReportReason;
  note: string | null;
  messages: { id: number; seat: 0 | 1; name: string; at: number; text: string; picked: boolean }[];
}

export const isReason = (value: unknown): value is ReportReason => typeof value === "string" && (REPORT_REASONS as readonly string[]).includes(value);
