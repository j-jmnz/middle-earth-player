// What the owner's statistics page reads from the stats Worker (`Ingest.ownerStats`, stats/owner-read.ts; the account server shows it at `/owner/stats`, accounts/routes-owner.ts). Types only, so the
// account server imports them. Unlike `/totals`, nothing here is held to the floor: only the project's owner reads it, after a Discord sign-in the account server checks.
import type { Totals } from "./totals-types.ts";

/** One counter of the count signal: the devices of one kind of app and version that sent a first of a day, week, month or ever. */
export interface OwnerCounter {
  period: "day" | "week" | "month" | "ever";
  slot: string;
  app: string;
  version: string;
  n: number;
}

/** The games that ended on one UTC day. */
export interface OwnerDay {
  day: string;
  games: number;
  wins: number;
  verified: number;
}

export interface OwnerStats {
  /** When the stats Worker read this. */
  readAt: number;
  /** The counters of the last OWNER_DAYS days, OWNER_WEEKS weeks, every month and ever, newest first. */
  counters: OwnerCounter[];
  /** The games of each day, newest first, for the last OWNER_DAYS days. */
  days: OwnerDay[];
  /** The document `GET /totals` answers, or null before the daily job's first run. */
  totals: Totals | null;
}
