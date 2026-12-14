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
