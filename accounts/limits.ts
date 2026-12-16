// The account server's limits (docs/architecture.md, Accounts). Every number is here, so a change is one line and the tests read the same constants.
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The largest online save: a backup file of the whole `user.db`. The Worker holds the body in memory, so it stays well under the 128 MiB of a Worker. */
export const MAX_SAVE_BYTES = 32 * 1024 * 1024;
/** How long the file a replacement displaced stays readable at `GET /save/previous`. */
export const SAFETY_COPY_MS = 7 * DAY;
/** How long a sign-in may take from `GET /sign-in` to the callback. The state is a sealed value that expires (store-pending.ts), so no row waits for it. */
export const STATE_MS = 10 * MINUTE;
/** How long the app has to collect the result of a callback with `POST /session`. */
export const GRANT_MS = 5 * MINUTE;
/** How many wrong or missing claims a grant takes before it is deleted. The code of the `poll` page is short, so it is held by this number and not by its size. */
export const MAX_CLAIM_TRIES = 5;
/** How long a link code, which adds a second provider, can be used. */
export const LINK_MS = 5 * MINUTE;
/** How long the player has to answer which online save to keep after a link met an identity with an account. */
export const JOIN_MS = 15 * MINUTE;
/** Tell me on Discord (accounts/store-tell.ts): the messages one player gets in a day, and the most players one table's opening tells (the oldest told first, so a few tables spread the messages and none makes an unbounded run of bot calls). */
export const TELL_PER_DAY = 3;
export const TELL_CAP = 25;
export const TELL_DAY_MS = DAY;
/** How long a session lasts. A session is not extended: the player signs in again after it. */
export const SESSION_MS = 90 * DAY;

/** A request rate limit: at most `max` requests of one kind for one account in each `windowMs`. No address is stored. */
export interface Rate {
  max: number;
  windowMs: number;
}
export const RATES = {
  upload: { max: 30, windowMs: HOUR },
  download: { max: 60, windowMs: HOUR },
  feats: { max: 60, windowMs: HOUR },
  /** Posts to the Discord server (accounts/routes-post.ts): at most 10 an hour for an account. */
  post: { max: 10, windowMs: HOUR },
  unpost: { max: 30, windowMs: HOUR },
  /** Public copies of a member's feats in #feats (`/feats`, routes-bot.ts): at most 3 an hour for an account. */
  share: { max: 3, windowMs: HOUR },
  link: { max: 20, windowMs: HOUR },
  join: { max: 10, windowMs: HOUR },
  /** Reads of the player's profile (`GET /profile`) and of their tables (`GET /rooms`): a screen that opens often. */
  profile: { max: 300, windowMs: HOUR },
  rooms: { max: 300, windowMs: HOUR },
  /** Display-name changes that reached the store, refused ones too (accounts/routes-profile.ts). */
  name: { max: 30, windowMs: HOUR },
  /** Tickets of either purpose (accounts/routes-rooms.ts). */
  ticket: { max: 60, windowMs: HOUR },
  /** Tickets that open a room: twenty a day (a UTC day) for an account (docs/plans/online-multiplayer.md, Decisions, Limits of an account). */
  opened: { max: 20, windowMs: DAY },
  /** Reads of the public list (`GET /rooms/public`): the lobby asks every few seconds while it is open, so a long visit stays under it. */
  lobby: { max: 1500, windowMs: HOUR },
  /** Blocks and unblocks, and the list of blocks. */
  block: { max: 120, windowMs: HOUR },
  /** Taps of Remind on Discord that reach the server (accounts/routes-remind.ts), refused ones too: ten an hour for an account, so a refused or failed send cannot be repeated without end. */
  remind: { max: 10, windowMs: HOUR },
  /** Fault reports the room server hands on for an account (`RoomDesk.reportFault`): five a day. */
  report: { max: 5, windowMs: DAY },
  /** Reads of the invite page's preview (`GET /rooms/preview`): the page has no account, so one count is kept for all of them (accounts/routes-lobby.ts), one for each caller (a keyed hash of its address) and one for each room code. */
  previewAll: { max: 1200, windowMs: MINUTE },
  previewCaller: { max: 60, windowMs: MINUTE },
  previewCode: { max: 30, windowMs: MINUTE },
  /** Wrong room codes the room server reports for an account (`RoomDesk.recordWrongCode`): ten in ten minutes, then a join ticket is refused. */
  wrongCode: { max: 10, windowMs: 10 * MINUTE },
  /** Chat reports from one account, on top of the room's own limit. */
  chatReport: { max: 5, windowMs: DAY },
} as const satisfies Record<string, Rate>;
export type RateKind = keyof typeof RATES;

/** The most feat rows one request holds. The ids are the known feats (feat-ids.ts), so a request over this is not from the app. */
export const MAX_FEAT_ROWS = 500;
/** The largest body of `POST /feats`, in bytes. */
export const MAX_FEATS_BODY = 128 * 1024;
/** The most printed-achievement rows one request holds (more than the booklets print). */
export const MAX_PRINTED_ROWS = 500;
/** The earliest date a feat row may carry (1 January 2020): an earlier one is moved to it. A later one than the server's clock is moved back to the clock, as the save's time of change is. */
export const FEAT_EPOCH = Date.UTC(2020, 0, 1);

/** The most game rows one upload hands to the stats Worker (accounts/save-games.ts): the newest games, so an upload makes a bounded number of service calls (`MAX_BATCH` rows each). A player's real save holds a few hundred. */
export const MAX_STATS_ROWS = 2000;

/** The most bytes of the JSON file of a fault report the account server hands to the bot. The room's own limit (protocol, MAX_REPORT_BYTES) is the same number. */
export const MAX_REPORT_BYTES = 120 * 1024;

/** The most rooms one account hosts that are not closed (the table of rooms counts them; a room's first write is refused at this number). */
export const MAX_OPEN_ROOMS = 5;
/** How long a socket ticket lives (accounts/store-tickets.ts). It is redeemed once. */
export const TICKET_MS = 60 * SECOND;
/** The length of a display name, in characters (accounts/name-rules.ts). */
export const NAME_MIN = 3;
export const NAME_MAX = 20;
/** The time a display name stays after a change before it may change again. The first pick is free: it does not start the time. */
export const NAME_CHANGE_MS = 7 * DAY;
/** How long a room's row outlives its last write. The room server deletes its rooms after 30 days with no move and removes the row then; this is the daily run's backstop. */
export const ROOM_ROW_MS = 31 * DAY;

/** The most public tables one list answer holds (accounts/store-lobby.ts). The filters run in the app over this list, so it is also the most a player can filter. */
export const MAX_PUBLIC_TABLES = 100;
/** How long a table that filled stays in the public list, marked Just filled, so the rows do not jump while a player reads. */
export const JUST_FILLED_MS = 2 * MINUTE;
/** The time between two reminders from one player at one table: one in ten minutes (docs/plans/online-multiplayer.md, Decisions, Recommended by the agent). */
export const REMIND_GAP_MS = 10 * MINUTE;
/** The most players one account blocks. */
export const MAX_BLOCKS = 200;

/** How long a chat report is kept (migrations/0012_chat.sql): long enough to answer a complaint about a ban, no longer. docs/online-chat-duties.md, What the build keeps. */
export const CHAT_REPORT_KEEP_MS = 180 * DAY;
/** How long a ban is kept after it ended, so the owner can answer a complaint and a banned person who signs up again is still refused while it runs. */
export const BAN_KEEP_MS = 365 * DAY;
/** The most bytes of one chat report the room hands on. */
export const MAX_CHAT_REPORT_BYTES = 24 * 1024;
