// The room's limits and times (docs/architecture.md, Room server, Protocol). Every number is here, so a change is one line and the app, the room and the tests read the same constants.
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The protocol version a client names in its first message. A room that does not know it refuses, and says which side must update (`refused`, `update`). */
export const PROTOCOL_VERSION = 1;

/** How long the room counts, from the moment both seats are ready, before it deals (docs/architecture.md, Room server, The pure room). */
export const DEAL_COUNT_MS = 3000;

/** A rate limit: at most `max` messages of one kind from one account in each `windowMs`. */
export interface Rate {
  max: number;
  windowMs: number;
}

/** One intent, as JSON, in UTF-8 bytes. */
export const MAX_INTENT_BYTES = 4096;
/** One message of automatic answers: the intents in it, and the whole message in bytes. */
export const MAX_BATCH_ITEMS = 60;
export const MAX_BATCH_BYTES = 32 * 1024;
/** One deck, as JSON. */
export const MAX_DECK_BYTES = 16 * 1024;
/** One live signal, the whole message in bytes. */
export const MAX_SIGNAL_BYTES = 256;
/** One state copy (a repair), the `state` value as JSON. */
export const MAX_STATE_COPY_BYTES = 128 * 1024;
/** One fault report (the `report` message's `report` value as JSON): under the largest message the room reads, so a report that fits is never dropped unparsed. */
export const MAX_REPORT_BYTES = 120 * 1024;
/** The most fault reports a room takes from one seat for all the faults of a game. */
export const MAX_REPORTS_PER_SEAT = 8;
/** The room's bytes around a value a limit above measures: the message's own fields. */
export const ENVELOPE_BYTES = 512;
/** The largest message the room reads at all; a longer one is dropped unparsed and its socket closed. */
export const MAX_MESSAGE_BYTES = MAX_STATE_COPY_BYTES + ENVELOPE_BYTES;
/** Any message that is not one of the kinds above, the whole message in bytes. */
export const MAX_SMALL_BYTES = 8 * 1024;
/** The most digests one message holds (one for each answer of a batch). */
export const MAX_DIGEST_ITEMS = 60;
/** The most entries a log holds, every kind counted. */
export const MAX_LOG_ENTRIES = 5000;
/** The most spectators of one room. */
export const MAX_SPECTATORS = 8;
/** The most removed spectators a room remembers, so none comes back: the oldest is forgotten past it. */
export const MAX_UNWATCHED = 32;
/** The entries in one page of a resume. */
export const PAGE_ENTRIES = 500;

/** The rates, by kind of message. `flood` counts every message of an account before it is read; the others count after the kind is known. */
export const RATES = {
  flood: { max: 100, windowMs: SECOND },
  intent: { max: 20, windowMs: SECOND },
  digest: { max: 20, windowMs: SECOND },
  signal: { max: 15, windowMs: SECOND },
  /** Point (a signal that marks a card or a place for the other seat): a few a window, on top of the signal rate. */
  point: { max: 3, windowMs: 5 * SECOND },
  control: { max: 10, windowMs: SECOND },
  /** Table chat: a few lines in a window (docs/online-chat-duties.md, What the build keeps). */
  chat: { max: 5, windowMs: 10 * SECOND },
  /** A report of the other seat is a rare act. */
  chatReport: { max: 3, windowMs: HOUR },
} as const satisfies Record<string, Rate>;
export type RateKind = keyof typeof RATES;

/** A waiting room (before the deal) closes this long after its host's last connection ended. */
export const WAITING_ROOM_MS = 30 * MINUTE;
/** A socket that has not finished its hello and ticket this long after it connected is closed. */
export const PENDING_SOCKET_MS = 30 * SECOND;
/** The most sockets a room holds that have not finished their hello and ticket; the next one is closed at once. */
export const MAX_PENDING_SOCKETS = 16;
/** A room is deleted this long after its last move. */
export const ROOM_LIFETIME_MS = 30 * DAY;
/** A seat with no connection this long can be taken by the other player (docs/plans/online-multiplayer.md, Decisions, Recommended by the agent: An absent player). */
export const ABSENT_SEAT_MS = 7 * DAY;
/** The room writes its last-move time at most this often, so a move does not rewrite the room's head. */
export const TOUCH_GRANULARITY_MS = HOUR;

/** The client's keep-alive: the text it sends every `PING_EVERY_MS`, and the text the socket answers without waking the object (the Hibernation API's auto-response). */
export const PING_TEXT = "ping";
export const PONG_TEXT = "pong";
export const PING_EVERY_MS = 25 * SECOND;
/** A client that lost its socket connects again after a random wait in this range, then longer. */
export const RECONNECT_FIRST_MS = { min: SECOND, max: 5 * SECOND } as const;

/** The WebSocket close codes of the room (4000 to 4999 are free for an application). `reason` is the matching word of `refused`. */
export const CLOSE_CODES = {
  protocol: 4000,
  bad_message: 4001,
  taken_over: 4002,
  ticket: 4003,
  no_room: 4004,
  full: 4005,
  signed_out: 4006,
  banned: 4007,
  closed: 4008,
  expired: 4009,
  too_big: 4010,
  room_limit: 4011,
  not_ready: 4012,
  spectators_off: 4013,
  timeout: 4014,
  removed: 4015,
  left: 4016,
  gave: 4017,
  taken: 4018,
  ended: 4019,
  unwatched: 4020,
} as const;
export type CloseReason = keyof typeof CLOSE_CODES;
