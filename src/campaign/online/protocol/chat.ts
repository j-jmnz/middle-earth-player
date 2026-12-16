// Table chat (docs/architecture.md, Room server, Chat relay; docs/online-chat-duties.md): plain text between the two seats of one table. A message has no markup, no link that opens and no picture; the room cleans
// its text (`cleanChat`), counts it against a rate and keeps the last `CHAT_BUFFER` of a table in its own storage so a reconnect and a report have their context. A spectator neither reads nor writes it.
import { z } from "zod";

import { PublicIdSchema, SeatSchema } from "./common.ts";
import { ChatPhraseSchema } from "./phrases.ts";

/** The most characters of one message, after the room cleaned it. */
export const MAX_CHAT_CHARS = 280;
/** The messages a room keeps for a table: the newest, so the storage stays bounded. */
export const CHAT_BUFFER = 100;
/** The messages before the reported one that a report carries (the reported one is added). */
export const REPORT_CONTEXT = 20;
/** The most messages a player picks in one report. */
export const MAX_REPORT_PICKS = 5;
/** The most characters of the reporter's own text in a report, and of a moderator's reason. */
export const MAX_REPORT_NOTE = 200;
/** The most characters of a ban's reason text the banned player reads. */
export const MAX_BAN_TEXT = 200;

/** A message sent again by the same seat inside this time with the same text is dropped, so a stuck key or a resend shows once. */
export const CHAT_REPEAT_MS = 2000;

/** The reasons a player picks for a report, and the reasons a moderator gives a ban. */
export const REPORT_REASONS = ["abuse", "hate", "threat", "privacy", "spam", "minor", "other"] as const;
export const ReportReasonSchema = z.enum(REPORT_REASONS);
export type ReportReason = z.infer<typeof ReportReasonSchema>;

/** What a ban closes: the table chat, or online play (the ticket). */
export const BanScopeSchema = z.enum(["chat", "play"]);
export type BanScope = z.infer<typeof BanScopeSchema>;

/** A ban as the banned player reads it: the reason, the words, when it ends (null: no end). The statement of reasons (docs/online-chat-duties.md, What the owner must do, a ban with a statement of reasons). */
export const BanNoticeSchema = z.strictObject({ scope: BanScopeSchema, reason: ReportReasonSchema, text: z.string().max(MAX_BAN_TEXT), until: z.int().min(0).nullable() });
export type BanNotice = z.infer<typeof BanNoticeSchema>;

/** One stored message. `id` counts up from 1 in a table and never repeats; `at` is the room's clock in milliseconds. */
export const ChatMessageSchema = z.strictObject({ id: z.int().min(1), seat: SeatSchema, at: z.int().min(0), text: z.string().min(1).max(MAX_CHAT_CHARS) });
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

/** One stored fixed phrase (`phrases.ts`): a line of the chat with an id in place of text. Only a client that asked with `phrases=1` is sent one, in `chat` and in `chatLog`. */
export const PhraseLineSchema = z.strictObject({ id: z.int().min(1), seat: SeatSchema, at: z.int().min(0), say: ChatPhraseSchema });
export type PhraseLine = z.infer<typeof PhraseLineSchema>;

/** A line of the table's chat as the panel shows it: a message, or a fixed phrase. */
export const ChatEntrySchema = z.union([ChatMessageSchema, PhraseLineSchema]);
export type ChatEntry = z.infer<typeof ChatEntrySchema>;
/** A line is a fixed phrase, not text a player wrote. */
export const isPhrase = (line: ChatEntry): line is PhraseLine => "say" in line;

/** What the room says about the chat to a seat at its join: whether it accepted the rules, and its ban if one runs. */
export const ChatStateSchema = z.strictObject({ accepted: z.boolean(), ban: BanNoticeSchema.nullable() });
export type ChatState = z.infer<typeof ChatStateSchema>;

/** What a seat sends: the text. The room cleans it again whatever the client did. */
export const ChatTextSchema = z.string().min(1).max(MAX_CHAT_CHARS * 4);

/** A report: the messages the reporter picked by id (none: the player's name only), a reason and an optional note. The room reads the messages from its own buffer. */
export const ChatReportSchema = z.strictObject({
  about: PublicIdSchema,
  ids: z.array(z.int().min(1)).max(MAX_REPORT_PICKS),
  reason: ReportReasonSchema,
  note: z.string().max(MAX_REPORT_NOTE).optional(),
});
export type ChatReport = z.infer<typeof ChatReportSchema>;

// Characters a message never holds: controls (newline included, which becomes a space), the zero-width and joiner marks, the bidirectional overrides and isolates, the byte order mark and the line and paragraph
// separators. A letter, a digit, a mark of a script, punctuation and an emoji stay.
const REMOVED = /[\p{Cc}\p{Cf}\u2028\u2029\u00ad]/gu;
const SPACES = /[\s\u00a0]+/gu;
// An emoji sequence needs its joiner and variation selector, which are format marks: keep them between two non-space characters that form a pictograph.
const KEEP_JOINED = /(\p{Extended_Pictographic}\ufe0f?)\u200d(?=\p{Extended_Pictographic})/gu;

/** The text as the room keeps it: no control or invisible character, runs of spaces made one, the ends trimmed, and at most `MAX_CHAT_CHARS` characters. Empty when nothing is left. */
export function cleanChat(text: string): string {
  const joined = text.normalize("NFC").replace(KEEP_JOINED, "$1\ue000");
  const spaced = joined.replace(SPACES, " ").replace(REMOVED, "").replaceAll("\ue000", "\u200d").trim();
  return Array.from(spaced).slice(0, MAX_CHAT_CHARS).join("").trim();
}
