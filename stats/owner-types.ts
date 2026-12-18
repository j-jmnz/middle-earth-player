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

/** One stored game, as the owner's page reads it: the row's fields (docs/architecture.md, What a game row holds) without the run's hash. */
export interface OwnerGame {
  day: string;
  scenario: string;
  kind: string;
  difficulty: string;
  modeCard: string | null;
  seats: number;
  /** Each seat's heroes, as sorted codes joined by a comma. */
  lineups: string[];
  decks: string;
  result: string;
  lossCause: string | null;
  rounds: number;
  score: number | null;
  /** Each seat's threat at the end. */
  threats: number[];
  minutes: number | null;
  engine: number | null;
  heroesDestroyed: number | null;
  verified: boolean;
  /** The enemies destroyed, by printed name, with how many times. */
  enemies: [name: string, count: number][];
  feats: string[];
}

/** One dealt online game's end (stats/online.ts): no room code, account or time of day. */
export interface OwnerOnline {
  day: string;
  scenario: string;
  difficulty: string | null;
  isPublic: boolean;
  /** won, lost, resigned, stopped, taken, ended or abandoned (stats/online.ts, `ONLINE_ENDS`). */
  end: string;
  cause: string | null;
  rounds: number | null;
  minutes: number | null;
}

export interface OwnerStats {
  /** When the stats Worker read this. */
  readAt: number;
  /** The counters of the last OWNER_DAYS days, OWNER_WEEKS weeks, every month and ever, newest first. */
  counters: OwnerCounter[];
  /** The newest OWNER_GAMES games, newest first, and how many are stored in all. */
  games: OwnerGame[];
  gamesTotal: number;
  /** The newest OWNER_GAMES online game ends, newest first, and how many are stored in all. */
  online: OwnerOnline[];
  onlineTotal: number;
  /** The document `GET /totals` answers, or null before the daily job's first run. */
  totals: Totals | null;
}
