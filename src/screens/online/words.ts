// Every sentence of the online screens that the account module does not own (docs/architecture.md, Online session, The screens): the briefing's Online choice, the sign-in and display-name sheets, the waiting room, the
// Join with a link control and the name sheet. Plain functions of their inputs, so a test reads each one. Refusals of the account server are `refusalText` (account/words.ts). A feature's own words are beside it: `chat/`, `public/`,
// `block/`, `watch/`, `remind/` and `seat/words.ts`.
import type { NameFault, Reason, Refusal } from "../account/api";
import { refusalText } from "../account/words";
import { bannedSentence } from "./chat/words";
import { awayLong, awaySpan } from "./connection/words";
import { dayLabel } from "./when";
import { tableDifficultyParts } from "../data/difficulty-words";
import { NO_ANSWER, NO_SOCKET, type EndReason, type FailedTries, type Status } from "../../campaign/online";
import type { Opened } from "./host-run";
import { wordsNow, type Words } from "../../ui/words";

/** What a refused display name says: the rule it broke, or the account server's own refusal. */
export function nameWords(refusal: Refusal, now: number = Date.now(), w: Words = wordsNow()): string {
  if (refusal.reason === "bad_request" && refusal.fault) return faultWords(refusal.fault, w);
  if (refusal.reason === "name_too_soon" && refusal.nextChangeAt !== undefined) return w.onNameTooSoon({ date: dayLabel(refusal.nextChangeAt, now) });
  return refusalText(refusal.reason, refusal.retryAfter, w);
}

function faultWords(fault: NameFault, w: Words): string {
  switch (fault) {
    case "too_short":
      return w.onNameTooShort;
    case "too_long":
      return w.onNameTooLong;
    case "characters":
      return w.onNameCharacters;
    case "spaces":
      return w.onNameSpaces;
  }
}
export const removeLabel = (name: string, w: Words = wordsNow()): string => w.onRemoveLabel({ name });
/** What the Leave table sheet says for the guest who gives the seat up. */
export const leaveAsk = (w: Words = wordsNow()) => ({ title: w.onSeLeaveSheetTitle, body: w.onLeaveAskBody, keep: w.onSeLeaveStay }) as const;
export const removeAsk = (name: string, w: Words = wordsNow()) => ({ title: w.onRemoveAskTitle({ name }), body: w.onRemoveAskBody({ name }), keep: w.onRemoveAskKeep({ name }) });

/** Why a place at a table ended, as the waiting room says it. */
export function endedWords(reason: EndReason, w: Words = wordsNow()): string {
  switch (reason) {
    case "removed":
      return w.onEndedRemoved;
    case "left":
      return w.onEndedLeft;
    case "closed":
      return w.onEndedClosed;
    case "expired":
      return w.onEndedExpired;
    case "full":
      return w.onEndedFull;
    case "no_room":
      return w.onEndedNoRoom;
    case "gave":
      return w.onEndedGave;
    case "taken":
      return w.onEndedTaken;
    case "ended":
      return w.onEndedEnded;
    case "unwatched":
      return w.onEndedUnwatched;
    case "spectators_off":
      return w.onEndedSpectatorsOff;
  }
}

/** Why a ticket was refused for good (the store's `blocked`, a reason of the account server), as the waiting room says it. `no_name` and `unauthorized` open a sheet instead. */
export const blockedWords = (reason: string, w: Words = wordsNow()): string => bannedSentence(reason) ?? refusalText(reason as Reason, undefined, w);

/** Why the device has no place at a table yet, for the failed tries of its link: the table server out of reach (the account server gave the ticket), a room that did not answer, or the account server's own refusal. */
export function failedWords(failed: Pick<FailedTries, "reason" | "retryAfter">, w: Words = wordsNow()): string {
  if (failed.reason === NO_SOCKET) return w.onNoTableServer;
  if (failed.reason === NO_ANSWER) return w.onNoTableAnswer;
  return refusalText(failed.reason as Reason, failed.retryAfter, w);
}

/** What the screen that opened a table says when none opened. */
export function notOpenedWords(how: Exclude<Opened, { kind: "opened" }>, web: boolean, w: Words = wordsNow()): string {
  if (how.kind === "update") return updateTableLine(web, w);
  if (how.kind === "refused") return w.onTableNotOpened;
  return how.kind === "blocked" ? blockedWords(how.reason, w) : failedWords(how, w);
}

/** The line under a seat: its deck's state in words. */
export function seatState(seat: { hasDeck: boolean; ready: boolean; connected: boolean }, w: Words = wordsNow()): string {
  if (!seat.connected) return w.onAwayMark;
  if (!seat.hasDeck) return w.onNoDeckMark;
  return seat.ready ? w.onReadyMark : w.onNotReadyMark;
}

export const threatLine = (threat: number | null, w: Words = wordsNow()): string => w.onThreatLine({ threat });
export const blockButton = (name: string, w: Words = wordsNow()): string => w.onBlockButton({ name });
export const blockArmed = (name: string, w: Words = wordsNow()): string => w.onBlockArmed({ name });
export const blockNote = (name: string, w: Words = wordsNow()): string => w.onBlockNote({ name });
export const blockedDone = (name: string, w: Words = wordsNow()): string => w.onBlockedDone({ name });
export const playerNameHint = (name: string, w: Words = wordsNow()): string => w.onPlayerNameHint({ name });
export const statusMismatch = (name: string | null, w: Words = wordsNow()): string => w.onStatusMismatch({ name });
export const resignWords = (name: string, w: Words = wordsNow()): { title: string; body: string; keep: string; confirm: string } => ({ title: w.onResignTitle, body: w.onResignBody({ name }), keep: w.onResignKeep, confirm: w.onResignOpen });
export const resignAsked = (name: string, w: Words = wordsNow()): string => w.onResignAsked({ name });
export const resignWaiting = (name: string, w: Words = wordsNow()): string => w.onResignWaiting({ name });
export const deckSheetTitle = (name: string, w: Words = wordsNow()): string => w.onDeckSheetTitle({ name });
export const heroesTitle = (count: number, w: Words = wordsNow()): string => w.onHeroesTitle({ count });
export const deckTitle = (count: number, w: Words = wordsNow()): string => w.onDeckTitleCount({ count });
export const showDeckHint = (name: string, w: Words = wordsNow()): string => w.onShowDeckHint({ name });
/** A card of the deck sheet's grid to a screen reader: its name, its line and its copies. */
export const deckCardLabel = (name: string, line: string, copies: number, w: Words = wordsNow()): string => [name, line, copies > 1 ? w.onCopies({ count: copies }) : ""].filter((part) => part !== "").join(", ");
export const handsAsked = (name: string, w: Words = wordsNow()): string => w.onHandsAsked({ name });
export const handsWaiting = (name: string, w: Words = wordsNow()): string => w.onHandsWaiting({ name });
export const waitingUpdateLine = (name: string | null, w: Words = wordsNow()): string => w.onWaitingUpdateLine({ name });
/** The line for a table that needs a newer stamp: the Update button beside it opens the update sheet (src/screens/update/needed-sheet.tsx). */
export const updateTableLine = (web: boolean, w: Words = wordsNow()): string => w.onUpdateTableLine({ web });

/** What the table's one quiet line says about the connection, or null while the table is live and the other player is here. `now` is the clock the away time is read against. */
export function statusLine(status: Status, other: { name: string; connected: boolean; awaySince?: number | null } | null, web: boolean, now: number, w: Words = wordsNow()): string | null {
  switch (status.kind) {
    case "ended":
      return endedWords(status.reason, w);
    case "connecting":
      return w.onConnectingLine;
    case "disconnected":
      return w.onDroppedLine;
    case "syncing":
      return w.onStatusSyncing;
    case "repairing":
      return w.onStatusRepairing;
    case "waiting":
      return waitingUpdateLine(status.waitingFor, w);
    case "update":
      return updateTableLine(web, w);
    case "mismatch":
      return statusMismatch(other?.name ?? null, w);
    case "stopped":
      return status.reason === "world" ? w.onStatusStoppedWorld : w.onStatusStopped;
    case "live":
      return other && !other.connected ? awayLong(other.name, awaySpan(other.awaySince ?? null, now), now, w) : null;
    case "lobby":
    case "over":
    case "given":
      return null;
  }
}
export const waitingFor = (name: string, w: Words = wordsNow()): string => w.onWaitingFor({ name });
export const openTableHint = (scenario: string, w: Words = wordsNow()): string => w.onOpenTableHint({ scenario });
export const againOffered = (name: string, w: Words = wordsNow()): string => w.onAgainOffered({ name });
export const invitePageLine = (host: string, w: Words = wordsNow()): string => w.onInvitePageLineHost({ host });
export const inviteRowLine = (difficulty: string | null, threat: number | null, startingResources?: number, w: Words = wordsNow()): string => [w.onHostWord, ...tableDifficultyParts(difficulty, startingResources, w), ...(threat === null ? [] : [w.onThreatWord({ threat })])].join(" \u00B7 ");
