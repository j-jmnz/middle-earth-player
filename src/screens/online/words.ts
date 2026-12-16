// Every sentence of the online screens that the account module does not own (docs/architecture.md, Online session, The screens): the briefing's Online choice, the sign-in and display-name sheets, the waiting room, the
// Join with a link control and the name sheet. Plain functions of their inputs, so a test reads each one. Refusals of the account server are `refusalText` (account/words.ts). A feature's own words are beside it: `chat/`, `public/`,
// `block/`, `watch/`, `remind/` and `seat/words.ts`.
import type { NameFault, Reason, Refusal } from "../account/api";
import { refusalText } from "../account/words";
import { bannedSentence } from "./chat/words";
import { awayLong, awaySpan } from "./connection/words";
import { dayLabel } from "./when";
import type { EndReason, Status } from "../../campaign/online";
import { LEAVE_SHEET_TITLE, LEAVE_STAY } from "./seat/words";

// --- The briefing ---
export const ONLINE_WORD = "Online";
/** The mark beside the briefing's Players title while online play is a beta. */
export const BETA_ONLINE = "Online beta";
export const TABLE_TITLE = "Table";
export const PRIVATE_LINE = "A private table. Only a player who has the link can join.";
export const PRIVATE_WORD = "Private";
export const PUBLIC_WORD = "Public";
export const PUBLIC_LINE = "A public table shows in the list of public tables. Any signed-in player can join.";
/** What a public table makes visible: the host reads it where they choose Public. */
export const PUBLIC_SEEN_LINE = "Signed-in players see your display name, your heroes and the scenario.";
export const ANNOUNCE_LABEL = "Announce on Discord";
export const ANNOUNCE_HELP = "The bot posts this table, with your display name, in #tables until it fills. With Spectators on, it also posts the game for watchers, with both display names.";
export const OPEN_PUBLIC_NOTE = "The table shows in the list when you open it.";
export const OPEN_HANDS_LABEL = "Open hands";
export const OPEN_HANDS_HELP = "Each player can read the other's deck and hand.";
export const SPECTATORS_LABEL = "Spectators";
export const SPECTATORS_HELP = "Signed-in players with the link can watch.";
export const OPEN_TABLE = "Open table";
/** The briefing's rule name for a seat with no saved deck (`src/campaign/briefing.ts`), and what the online bar says of it. */
export const NO_DECK_RULE = "Choose a deck";
export const CHOOSE_DECK = "Choose a saved deck.";
export const OPEN_NOTE = "You get a link to send to the other player, who picks a deck in the waiting room.";
export const OPENING_LINE = "Opening the table.";
export const CANCEL_OPEN = "Cancel";
export const TABLE_NOT_OPENED = "The table did not open. Check the connection, then try again.";

// --- The sign-in sheet ---
export const SIGN_IN_TITLE = "Sign in to play online";
export const SIGN_IN_BODY = "An online table needs an account, so the table knows who sits where. The choices you made stay as they are.";
export const SIGN_IN_PRIVACY = "The server keeps the id that Google or Discord gives it and your display name. It keeps no email and no picture.";
export const SIGN_IN_INVITE_BODY = "An online table needs an account, so the table knows who sits where. You come back to this table.";
export const SIGN_IN_LOBBY_BODY = "Public tables need an account, so the table knows who sits where. You come back to this list.";
export const SIGN_IN_CLOSE = "Cancel";
export const SIGN_IN_BUTTON = "Sign in";

// --- The display name ---
export const NAME_TITLE = "Pick a display name";
export const NAME_BODY = "The other player sees this name at the table. You can change it once in 7 days.";
export const NAME_LABEL = "Display name";
export const NAME_PLACEHOLDER = "Name";
export const NAME_SAVE = "Save name";
export const NAME_RULES = "3 to 20 characters: letters, digits, one space, hyphens and apostrophes.";
export const NAME_FROM_DISCORD = "Filled in from your Discord name.";
export const NAME_SAVING = "Saving the name.";

/** What a refused display name says: the rule it broke, or the account server's own refusal. */
export function nameWords(refusal: Refusal, now: number = Date.now()): string {
  if (refusal.reason === "bad_request" && refusal.fault) return faultWords(refusal.fault);
  if (refusal.reason === "name_too_soon" && refusal.nextChangeAt !== undefined) return `You changed your name a short time ago. You can change it again on ${dayLabel(refusal.nextChangeAt, now)}.`;
  return refusalText(refusal.reason, refusal.retryAfter);
}

function faultWords(fault: NameFault): string {
  switch (fault) {
    case "too_short":
      return "That name is too short. Use at least 3 characters.";
    case "too_long":
      return "That name is too long. Use at most 20 characters.";
    case "characters":
      return "That name holds a character a name cannot have. Use letters, digits, a space, a hyphen or an apostrophe.";
    case "spaces":
      return "That name has more than one space. Use one at most.";
  }
}

// --- The waiting room ---
export const ROOM_EYEBROW = "Waiting room";
export const CONNECTING_LINE = "Connecting to the table.";
export const DROPPED_LINE = "The connection dropped. The app is trying again.";
export const NO_OTHER = "Waiting for the other player.";
export const FREE_SEAT = NO_OTHER;
export const YOU_MARK = "You";
export const HOST_MARK = "Host";
export const AWAY_MARK = "Away";
export const READY_MARK = "Ready";
export const NOT_READY_MARK = "Not ready yet";
export const NO_DECK_MARK = "No deck yet";
export const DECK_TITLE = "Your deck";
export const READY_BUTTON = "I'm ready";
export const UNREADY_BUTTON = "Cancel ready";
export const READY_NOTE = "A new deck clears both Ready marks.";
export const DEAL_BUTTON = "Deal";

/** The one line above the waiting room's buttons: what holds the table back, said to the seat that reads it (null: nothing, or a spectator). `own` is this seat's line, `problem` the sentence that names a card the decks cannot share. */
export function lobbyLine(lobby: { wait: "seat" | "decks" | "cards" | "ready" | null; mine: 0 | 1 | null; problem: string | null; seats: readonly [{ name: string; hasDeck: boolean; ready: boolean } | null, { name: string; hasDeck: boolean; ready: boolean } | null] }): string | null {
  const host = lobby.seats[0];
  const own = lobby.mine === null ? null : lobby.seats[lobby.mine];
  if (lobby.mine === null || !own) return null;
  if (lobby.mine === 0) {
    // The free seat says it already.
    if (lobby.wait === "seat") return null;
    if (lobby.wait === "decks") return "Both players need a deck.";
    if (lobby.wait === "cards") return lobby.problem;
    return lobby.wait === "ready" ? "Both players need to be ready." : null;
  }
  if (!own.hasDeck || !own.ready) return "Pick a deck, then tap I'm ready.";
  if (lobby.wait === "cards") return lobby.problem;
  if (host && !host.ready) return `Waiting for ${host.name} to be ready.`;
  return `Waiting for ${host?.name ?? "the host"} to deal.`;
}
export const LEAVE_BUTTON = "Leave table";
export const CLOSE_BUTTON = "Close table";
export const CLOSE_TITLE = "Close this table?";
export const CLOSE_BODY = "The table is deleted and the other player is sent out. You cannot undo it.";
export const CLOSE_KEEP = "Keep it open";
export const CLOSE_CONFIRM = "Close table";
export const removeLabel = (name: string): string => `Remove ${name}`;
export const removeAsk = (name: string): { title: string; body: string; keep: string } => ({ title: `Remove ${name}?`, body: `${name} leaves the table and must use the link again.`, keep: `Keep ${name} at the table` });
export const LEAVE_ASK = { title: LEAVE_SHEET_TITLE, body: "Your seat is given up. You need the link to sit again.", keep: LEAVE_STAY } as const;
export const INVITE_TITLE = "Invite link";
export const INVITE_NOTE = "Send this link to the other player. It opens this waiting room.";
export const COPY_LINK = "Copy link";
export const SHARE_LINK = "Share link";
export const LINK_COPIED = "Link copied.";
export const LINK_NOT_COPIED = "The app could not copy the link. Select the link and copy it.";
export const TABLE_STARTING = "Loading the table.";
export const DECK_SENT = "Your deck is at the table.";

/** Why a place at a table ended, as the waiting room says it. */
export function endedWords(reason: EndReason): string {
  switch (reason) {
    case "removed":
      return "The host removed you from this table.";
    case "left":
      return "You left this table.";
    case "closed":
      return "The host closed this table.";
    case "expired":
      return "This table is closed.";
    case "full":
      return "This table is full.";
    case "no_room":
      return "That table does not exist, or it is closed.";
    case "gave":
      return "You gave your seat to the other player.";
    case "taken":
      return "The game went on at one device, so this table is closed.";
    case "ended":
      return "The game was ended, so this table is closed.";
    case "unwatched":
      return "A player at this table removed you from the spectators. You cannot watch this table again.";
    case "spectators_off":
      return "The players turned off Spectators, so you cannot watch this table now.";
  }
}

/** Why a ticket was refused for good (the store's `blocked`, a reason of the account server), as the waiting room says it. `no_name` and `unauthorized` open a sheet instead. */
export const blockedWords = (reason: string): string => bannedSentence(reason) ?? refusalText(reason as Reason);

/** The line under a seat: its deck's state in words. */
export function seatState(seat: { hasDeck: boolean; ready: boolean; connected: boolean }): string {
  if (!seat.connected) return AWAY_MARK;
  if (!seat.hasDeck) return NO_DECK_MARK;
  return seat.ready ? READY_MARK : NOT_READY_MARK;
}

export const threatLine = (threat: number | null): string => (threat === null ? "" : `Threat ${threat}`);

// --- Join with a link ---
export const ONLINE_TABLES_TITLE = "Online tables";
/** The folded Online tables header's words: how many tables, and how many wait for the player ("2 tables · Your turn at 1"). */
export const onlineTablesSummary = (tables: number, yourTurn: number): string => {
  const count = tables === 0 ? "No tables" : tables === 1 ? "1 table" : `${tables} tables`;
  return yourTurn > 0 ? `${count} \u00B7 Your turn at ${yourTurn}` : count;
};
export const JOIN_TITLE = "Join with a link";
export const JOIN_PLACEHOLDER = "Invite link or code";
export const JOIN_LABEL = "Invite link or code";
export const JOIN_BUTTON = "Join";
export const JOIN_BAD = "That is not an invite link. Paste the whole link, or the code at its end.";

// --- A player's name ---
export const PLAYER_SHEET_LINE = "A player at an online table.";
export const PLAYER_SHEET_CLOSE = "Close";
export const blockButton = (name: string): string => `Block ${name}`;
export const blockArmed = (name: string): string => `Tap again to block ${name}`;
export const blockNote = (name: string): string => `You do not see ${name}'s public tables or messages, and ${name} cannot join your tables. ${name} is not told.`;
export const blockedDone = (name: string): string => `${name} is blocked. You can unblock ${name} in Settings.`;
export const BLOCK_FAILED = "The block did not go through. Check the connection, then try again.";
export const playerNameHint = (name: string): string => `Open the sheet of ${name}`;


// --- The table ---
export const TABLE_BACK = "Scenarios";
export const STATUS_SYNCING = "Waiting for the table.";
export const STATUS_REPAIRING = "Repairing the table. Please wait.";
export const statusMismatch = (name: string | null): string => `Your app plays this game differently. Continue shows ${name ?? "the other player"}'s game in place of yours.`;
export const STATUS_CONTINUE = "Continue";
export const STATUS_STOPPED = "The table stopped. The two games no longer agree.";
export const STATUS_STOPPED_WORLD = "The table stopped. The two devices have different card data.";
export const UPDATE_BUTTON = "Update";
export const REPORT_BUTTON = "Send a fault report";
export const REPORT_SENT = "Fault report sent.";
export const REPORT_TOO_LARGE = "This table's report is too large to send.";
export const RESIGN_OPEN = "Ask to resign";
export const RESIGN_WITHDRAW = "Withdraw";
export const resignWords = (name: string): { title: string; body: string; keep: string; confirm: string } => ({ title: "Ask to resign?", body: `The game ends as a loss if ${name} agrees.`, keep: "Keep playing", confirm: RESIGN_OPEN });
export const resignAsked = (name: string): string => `${name} asks to resign. If you agree, the game ends as a loss.`;
export const resignWaiting = (name: string): string => `Waiting for ${name} to answer your request to resign.`;
export const RESIGN_AGREE = "Agree";
export const RESIGN_KEEP = "Keep playing";

// --- Open hands ---
/** The waiting room's line for both players while the table has Open hands on. */
export const OPEN_HANDS_LOBBY_LINE = "Open hands is on at this table. Each player can read the other's deck and hand.";
/** The waiting room's line for both players while the game will be posted on Discord for watchers. */
export const SPECTATE_POST_LOBBY_LINE = "This game is posted on Discord for watchers, with both display names.";
export const SHOW_DECK = "Show deck";
export const SHOW_DECK_CLOSE = "Close";
export const deckSheetTitle = (name: string): string => `${name}'s deck`;
export const OPEN_HANDS_SHEET_LINE = "Open hands is on at this table. Each player can read the other's deck.";
export const heroesTitle = (count: number): string => `Heroes \u00B7 ${count}`;
export const deckTitle = (count: number): string => `Deck \u00B7 ${count} ${count === 1 ? "card" : "cards"}`;
export const showDeckHint = (name: string): string => `Shows the deck of ${name}`;
/** A card of the deck sheet's grid to a screen reader: its name, its line and its copies. */
export const deckCardLabel = (name: string, line: string, copies: number): string => [name, line, copies > 1 ? `${copies} copies` : ""].filter((part) => part !== "").join(", ");
/** The table's quiet mark while hands are open. */
export const HANDS_OPEN_MARK = "Open hands";
export const handsAsked = (name: string): string => `${name} asks to turn on Open hands.`;
export const HANDS_ASKED_NOTE = "You would each see the other's hand.";
export const handsWaiting = (name: string): string => `Waiting for ${name} to agree to Open hands.`;
export const HANDS_AGREE = "Agree";
export const HANDS_KEEP = "Keep hands closed";
export const HANDS_WITHDRAW = "Withdraw";
export const waitingUpdateLine = (name: string | null): string => (name ? `Waiting for ${name} to update.` : "Waiting for the other player to update.");
/** The line for a table that needs a newer stamp: the Update button beside it opens the update sheet (src/screens/update/needed-sheet.tsx). */
export const updateTableLine = (web: boolean): string => (web ? "This table needs a newer version of this page." : "This table needs a newer version of the app.");

/** What the table's one quiet line says about the connection, or null while the table is live and the other player is here. `now` is the clock the away time is read against. */
export function statusLine(status: Status, other: { name: string; connected: boolean; awaySince?: number | null } | null, web: boolean, now: number): string | null {
  switch (status.kind) {
    case "ended":
      return endedWords(status.reason);
    case "connecting":
      return CONNECTING_LINE;
    case "disconnected":
      return DROPPED_LINE;
    case "syncing":
      return STATUS_SYNCING;
    case "repairing":
      return STATUS_REPAIRING;
    case "waiting":
      return waitingUpdateLine(status.waitingFor);
    case "update":
      return updateTableLine(web);
    case "mismatch":
      return statusMismatch(other?.name ?? null);
    case "stopped":
      return status.reason === "world" ? STATUS_STOPPED_WORLD : STATUS_STOPPED;
    case "live":
      return other && !other.connected ? awayLong(other.name, awaySpan(other.awaySince ?? null, now), now) : null;
    case "lobby":
    case "over":
    case "given":
      return null;
  }
}

// --- The Online tables list ---
export const YOUR_TURN = "Your turn";
export const waitingFor = (name: string): string => `Waiting for ${name}`;
export const WAITING_ROOM_STATE = "Waiting room";
export const TABLE_OVER = "Finished";
export const TABLE_STOPPED = "Stopped";
export const NO_OTHER_PLAYER = NO_OTHER;
export const NO_TABLES = "No online tables yet.";
export const LIST_FAILED = "The list did not load. Check the connection, then try again.";
export const openTableHint = (scenario: string): string => `Open the table for ${scenario}`;

// --- The result ---
export const RESULT_BACK = "Scenarios";
export const RESULT_DONE = "Done";
export const PLAY_AGAIN = "Play again";
export const AGAIN_OPENING = "Opening a new table.";
export const AGAIN_FAILED = "The new table did not open. Check the connection, then try again.";
export const RESULT_CLOSED = "This game's result was closed.";
export const RESULT_NOT_OVER = "The game is not over yet.";
export const againOffered = (name: string): string => `${name} opened a new table.`;
export const JOIN_AGAIN = "Join the new table";

// --- The invite page (a phone's browser, before the waiting room) ---
export const INVITE_PAGE_EYEBROW = "Invite · Private table";
export const INVITE_PAGE_EYEBROW_READ = "Invite";
export const INVITE_PAGE_TITLE = "Join a table";
export const INVITE_PAGE_LINE = "You are invited to this table.";
export const INVITE_PAGE_ROW = "Private table";
export const invitePageLine = (host: string): string => `${host} invites you to this table.`;
export const inviteRowLine = (difficulty: string | null, threat: number | null): string => ["Host", difficulty, threat === null ? null : `Threat ${threat}`].filter((part) => part !== null).join(" \u00B7 ");
export const INVITE_PAGE_ROW_NOTE = "The scenario and the host show when you join.";
export const INVITE_PAGE_NOTE = "Have the app on this phone? Open the table there. Your saved decks are in the app.";
export const OPEN_IN_APP = "Open in the app";
export const PLAY_IN_BROWSER = "Play in the browser";
export const APP_NOT_OPENED = "Nothing opened? The app is not on this phone. Play in the browser, or install the app first.";

/** The title and the button of the screen of a table the player cannot join (removed, banned, refused). */
export const CANNOT_JOIN_TITLE = "You cannot join this table";
export const SCENARIOS_BUTTON = "Scenarios";
