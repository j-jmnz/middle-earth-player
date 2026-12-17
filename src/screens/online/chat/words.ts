// The words of table chat (docs/design-system.md, Online play; docs/online-chat-duties.md): the panel, the Chat pill, the rules sheet, the Report sheet and the ban sentence. Every string a player reads is here.
import type { BanNotice, ChatEntry, ChatPhrase, ReportReason } from "../../../campaign/online/protocol";
import { isPhrase } from "../../../campaign/online/protocol";

import { CONTACT_ADDRESS } from "../../account/contact";
import { dayLabel } from "../when";
import { wordsNow, type Words } from "../../../ui/words";
export const chatPillHint = (unread: number, muted = false, w: Words = wordsNow()): string => w.onChChatPillHint({ unread, muted });
export const messageHint = (name: string, w: Words = wordsNow()): string => w.onChMessageHint({ name });
/** When a message was sent, to a screen reader: "Sent at 14:02." */
export const sentAt = (time: string, w: Words = wordsNow()): string => w.onChSentAt({ time });
/** The words beside the waiting room's badge. */
export const unreadWords = (unread: number, w: Words = wordsNow()): string => w.onChUnreadWords({ unread });
/** The count on the Chat pill's badge: up to 9, then "9+". */
/** The count on the Chat pill: nine at most, then 9+. */
export const unreadBadge = (unread: number): string => (unread > 9 ? "9+" : String(unread));
export const rulesLines = (w: Words = wordsNow()): readonly string[] => [w.onChRulesLine1, w.onChRulesLine2, w.onChRulesLine3];

export const reportTitle = (name: string, w: Words = wordsNow()): string => w.onChReportTitle({ name });
export const reportReasons = (w: Words = wordsNow()): Readonly<Record<ReportReason, string>> => ({
  abuse: w.onChReasonAbuse,
  hate: w.onChReasonHate,
  threat: w.onChReasonThreat,
  privacy: w.onChReasonPrivacy,
  spam: w.onChReasonSpam,
  minor: w.onChReasonMinor,
  other: w.onChReasonOther,
});
export const reportPicked = (picked: number, most: number, w: Words = wordsNow()): string => w.onChReportPicked({ picked, most });
export const reportDone = (w: Words = wordsNow()): string => w.onChReportDone({ contact: CONTACT_ADDRESS });

export const nameSheetReport = (name: string, w: Words = wordsNow()): string => w.onChNameSheetReport({ name });

/** The words of each fixed phrase of the chat (`protocol/phrases.ts`): the room holds the id, the app says the words. A phrase is no text a player wrote, so it is not reported and needs no rules. */
export const chatPhraseWords = (w: Words = wordsNow()): Readonly<Record<ChatPhrase, string>> => ({
  goodPlan: w.onChPhraseGoodPlan,
  wait: w.onChPhraseWait,
  keepOneToDefend: w.onChPhraseKeepOneToDefend,
  yourCall: w.onChPhraseYourCall,
  wellPlayed: w.onChPhraseWellPlayed,
  thanks: w.onChPhraseThanks,
});
/** The words of a line: a phrase's words, or the message's text. */
export const lineWords = (line: ChatEntry, w: Words = wordsNow()): string => (isPhrase(line) ? chatPhraseWords(w)[line.say] : line.text);
/** What a screen reader hears for a phrase of the other player. */
export const phraseHint = (name: string, words: string, w: Words = wordsNow()): string => w.onChPhraseHint({ name, words });
/** The note when the other player's app cannot show phrases. */
export const phrasesOlder = (name: string, w: Words = wordsNow()): string => w.onChPhrasesOlder({ name });
export const freeWaiting = (name: string, w: Words = wordsNow()): string => w.onChFreeWaiting({ name });
export const freeAsked = (name: string, w: Words = wordsNow()): string => w.onChFreeAsked({ name });

const reasonWords = (reason: ReportReason, w: Words): string => {
  switch (reason) {
    case "abuse":
      return w.onChBanAbuse;
    case "hate":
      return w.onChBanHate;
    case "threat":
      return w.onChBanThreat;
    case "privacy":
      return w.onChBanPrivacy;
    case "spam":
      return w.onChBanSpam;
    case "minor":
      return w.onChBanMinor;
    case "other":
      return w.onChBanOther;
  }
};

/**
 * The sentence a banned player reads (docs/online-chat-duties.md, a statement of reasons): what the moderator closed, why, until when, the moderator's note and where to write. The same words stand where the ticket is refused and in the chat panel.
 * The date is UTC, so the sentence reads the same on every device. The note is the moderator's own words, under its own label so it does not read as a second reason.
 */
export function banSentence(ban: BanNotice, contact: string = CONTACT_ADDRESS, w: Words = wordsNow()): string {
  const what = ban.scope === "play" ? w.onChBanScopePlay : w.onChBanScopeChat;
  const until = ban.until === null ? "" : w.onChBanUntil({ date: dayLabel(ban.until, undefined, true, w) });
  const note = ban.text.trim() === "" ? "" : w.onChBanNote({ text: ban.text.trim() });
  return w.onChBanSentence({ what, reason: reasonWords(ban.reason, w), until, note, contact });
}

const BANNED = "banned:";
/** A ban as the store's `blocked` text: the marker and the sentence. `bannedSentence` reads it back; any other text is a reason of the account server. */
export const banBlock = (ban: BanNotice): string => `${BANNED}${banSentence(ban)}`;
export const bannedSentence = (blocked: string): string | null => (blocked.startsWith(BANNED) ? blocked.slice(BANNED.length) : null);
