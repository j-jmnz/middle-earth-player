// The account server's limits (docs/architecture.md, Accounts). Every number is here, so a change is one line and the tests read the same constants.
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The largest online save: a backup file of the whole `user.db`. The Worker holds the body in memory, so it stays well under the 128 MiB of a Worker. */
export const MAX_SAVE_BYTES = 32 * 1024 * 1024;
/** How long the file a replacement displaced stays readable at `GET /save/previous`. */
export const SAFETY_COPY_MS = 7 * DAY;
/** How long a sign-in may take from `GET /sign-in` to the callback. */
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
/** How far ahead of the server's clock a device's time of last change may be (clocks differ). */
export const CLOCK_SKEW_MS = DAY;

/** A request rate limit: at most `max` requests of one kind for one account in each `windowMs`. No address is stored. */
export interface Rate {
  max: number;
  windowMs: number;
}
export const RATES = {
  upload: { max: 30, windowMs: HOUR },
  download: { max: 60, windowMs: HOUR },
  link: { max: 20, windowMs: HOUR },
  join: { max: 10, windowMs: HOUR },
} as const satisfies Record<string, Rate>;
export type RateKind = keyof typeof RATES;

/** The most sign-ins that may be waiting at once. Without an account there is nothing to count them against, and no address is kept, so a flood is held by the table's size. */
export const MAX_PENDING_SIGN_INS = 5000;
