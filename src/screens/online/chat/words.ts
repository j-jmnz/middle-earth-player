// The words of table chat (docs/design-system.md, Online play; docs/online-chat-duties.md): the panel, the Chat pill, the rules sheet, the Report sheet and the ban sentence. Every string a player reads is here.
import type { BanNotice, ChatEntry, ChatPhrase, ReportReason } from "../../../campaign/online/protocol";
import { isPhrase } from "../../../campaign/online/protocol";

import { CONTACT_ADDRESS } from "../../account/contact";
import { dayLabel } from "../when";

export const CHAT_TITLE = "Table chat";
export const CHAT_PILL = "Chat";
/** The Chat pill's word while the table's chat is muted: the pill says it, so the player does not forget. */
export const CHAT_PILL_MUTED = "Muted";
export const chatPillHint = (unread: number, muted = false): string => (muted ? "Chat, muted" : unread > 0 ? `Chat, ${unread} new ${unread === 1 ? "message" : "messages"}` : "Chat");
export const CHAT_CLOSE = "Close chat";
export const CHAT_PLACEHOLDER = "Message";
export const CHAT_SEND = "Send";
export const CHAT_NOTE = "Text only. Hold a message to report it.";
export const CHAT_YOU = "You";
export const CHAT_EMPTY = "No messages yet. Say hello to the other player.";
export const CHAT_DOWN = "The table is not connected. Your message did not go.";
export const CHAT_OFF = "Chat is off on this device. You can turn it on in Settings, under Online play.";
export const messageHint = (name: string): string => `Message from ${name}. Long press to report it.`;
export const REPORT_ACTION = "Report this message";
/** When a message was sent, to a screen reader: "Sent at 14:02." */
export const sentAt = (time: string): string => `Sent at ${time}.`;
/** The words beside the waiting room's badge. */
export const unreadWords = (unread: number): string => (unread === 1 ? "1 new message" : `${unread} new messages`);
/** The count on the Chat pill's badge: up to 9, then "9+". */
export const unreadBadge = (unread: number): string => (unread > 9 ? "9+" : String(unread));

export const RULES_TITLE = "Before your first message";
export const RULES_LINES = [
  "Chat is for the game. Be decent to the other player.",
  "No insults, threats or hate. No private data of other people. No adverts.",
  "The server stores a table's messages while the table exists. A player can report a message, and a moderator can then read it. A moderator can ban an account.",
] as const;
export const RULES_ACCEPT = "I accept";
export const RULES_LATER = "Cancel";

export const reportTitle = (name: string): string => `Report ${name}`;
export const REPORT_BODY = "Pick the messages that the moderators must read.";
export const REPORT_NO_MESSAGES = "No messages from this player are kept for this table. The report sends the name.";
export const REPORT_REASON = "Reason";
export const REPORT_REASONS: Readonly<Record<ReportReason, string>> = {
  abuse: "Insults",
  hate: "Hate",
  threat: "Threats",
  privacy: "Private data",
  spam: "Adverts",
  minor: "A child",
  other: "Other",
};
export const REPORT_NOTE = "Your report sends the picked messages, the two names and this table's code to the moderators. One person reads reports, so an answer can take days. Block works at once.";
export const REPORT_SEND = "Send report";
export const REPORT_SENDING = "Sending";
export const REPORT_CANCEL = "Cancel";
export const REPORT_CLOSE = "Close";
export const reportPicked = (picked: number, most: number): string => `${picked} of ${most} picked`;
export const REPORT_DONE = `Report sent. The moderators will read it. To write to them, use ${CONTACT_ADDRESS}.`;
export const REPORT_FAILED = "The report did not go. Check the connection, then try again.";
export const REPORT_LIMIT = "You sent many reports. Try again later.";

export const nameSheetReport = (name: string): string => `Report ${name}`;
export const nameSheetReportNote = "A report goes to the moderators with this name and the table's messages that you pick.";

/** The words of each fixed phrase of the chat (`protocol/phrases.ts`): the room holds the id, the app says the words. A phrase is no text a player wrote, so it is not reported and needs no rules. */
export const CHAT_PHRASE_WORDS: Readonly<Record<ChatPhrase, string>> = {
  goodPlan: "Good plan",
  wait: "Wait",
  keepOneToDefend: "I keep one to defend",
  yourCall: "Your call",
  wellPlayed: "Well played",
  thanks: "Thanks",
};
export const PHRASES_GROUP = "Phrases";
/** The words of a line: a phrase's words, or the message's text. */
export const lineWords = (line: ChatEntry): string => (isPhrase(line) ? CHAT_PHRASE_WORDS[line.say] : line.text);
/** What a screen reader hears for a phrase of the other player. */
export const phraseHint = (name: string, words: string): string => `${name} said: ${words}`;
/** The note when the other player's app cannot show phrases. */
export const phrasesOlder = (name: string): string => `${name}'s app is out of date, so it cannot show phrases.`;

/** The switch at a public table (docs/online-chat-duties.md, Fixed phrases): the field stays off until both players turn it on, and either can turn it off at once. */
export const FREE_TEXT = "Free text at this table";
export const FREE_OFF = "Free text is off at a public table until both players turn it on.";
export const freeWaiting = (name: string): string => `You turned free text on. It opens when ${name} turns it on.`;
export const freeAsked = (name: string): string => `${name} turned free text on. Turn it on to write.`;
export const FREE_ON = "Free text is on. Either player can turn it off at once.";

export const MUTE = "Mute";
export const UNMUTE = "Unmute";
export const MUTE_TABLE = "Mute chat at this table";
export const UNMUTE_TABLE = "Unmute chat at this table";

const REASON_WORDS: Readonly<Record<ReportReason, string>> = {
  abuse: "insults",
  hate: "hateful speech",
  threat: "threats",
  privacy: "private data of another person",
  spam: "adverts",
  minor: "a child at risk",
  other: "a breach of the chat rules",
};


/**
 * The sentence a banned player reads (docs/online-chat-duties.md, a statement of reasons): what the moderator closed, why, until when, the moderator's note and where to write. The same words stand where the ticket is refused and in the chat panel.
 * The date is UTC, so the sentence reads the same on every device. The note is the moderator's own words, under its own label so it does not read as a second reason.
 */
export function banSentence(ban: BanNotice, contact: string = CONTACT_ADDRESS): string {
  const what = ban.scope === "play" ? "your online play" : "your chat";
  const until = ban.until === null ? "" : ` until ${dayLabel(ban.until, undefined, true)} (UTC)`;
  const note = ban.text.trim() === "" ? "" : ` Their note: "${ban.text.trim()}"`;
  return `A moderator closed ${what} for ${REASON_WORDS[ban.reason]}${until}.${note} A person made this decision. To ask for a review, write to ${contact}.`;
}

/** The title of the screen where a ticket is refused for a ban, in place of the title of a table the player cannot join. */
export const BANNED_TITLE = "You cannot play online now";

const BANNED = "banned:";
/** A ban as the store's `blocked` text: the marker and the sentence. `bannedSentence` reads it back; any other text is a reason of the account server. */
export const banBlock = (ban: BanNotice): string => `${BANNED}${banSentence(ban)}`;
export const bannedSentence = (blocked: string): string | null => (blocked.startsWith(BANNED) ? blocked.slice(BANNED.length) : null);
