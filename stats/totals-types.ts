// The shape of the document `GET /totals` answers (totals-job.ts writes it). It imports no Worker module, so the app reads it with the same type. A cell with fewer than FLOOR games is not in it: a list
// simply lacks the entry, and an optional figure is absent.
export interface Spread {
  q1: number;
  median: number;
  q3: number;
}
export interface Rounds {
  won?: Spread;
  lost?: Spread;
}
export interface Rate {
  games: number;
  wins: number;
}
export interface ScenarioTotals extends Rate {
  id: string;
  rounds: Rounds;
  byDifficulty: (Rate & { difficulty: string; rounds: Rounds })[];
  /** How lost games ended: `share` is the part of the scenario's lost games that name a cause. */
  lossCauses: { cause: string; games: number; share: number }[];
  /** The median of the highest seat's threat at the end. */
  endThreat?: number;
  /** Heroes destroyed in a game on average, over the games that kept the fact. */
  heroesDestroyed?: { games: number; average: number };
  /** The minutes of play (the table on screen, rounded to five): the quartiles over the games that kept them. */
  minutes?: Spread & { games: number };
  /** The enemies destroyed most: the times destroyed in all and the games that destroyed one. */
  enemies: { name: string; destroyed: number; games: number }[];
  /** The line-ups (a seat's heroes) played most, as in the slice's list. A two-handed game counts for each seat's line-up. */
  lineups: (Rate & { lineup: string })[];
}
export interface HeroTotals extends Rate {
  code: string;
  bySeats: (Rate & { seats: number })[];
}
/** The figures of one set of games: every game, or only the verified ones. */
export interface Slice extends Rate {
  byMonth: { month: string; games: number }[];
  /** The games by the UTC day they ended, for the months in `byMonth`. Absent in a document written before it was added. */
  byDay?: { day: string; games: number }[];
  bySeats: { seats: number; games: number }[];
  scenarios: ScenarioTotals[];
  heroes: HeroTotals[];
  /** The line-ups played most, over all scenarios. A two-handed game counts for each seat's line-up. */
  lineups: (Rate & { lineup: string })[];
  difficulties: (Rate & { difficulty: string })[];
  modeCards: (Rate & { modeCard: string })[];
  /** Campaign games against standalone ones. Absent in a document written before it was added. */
  kinds?: (Rate & { kind: string })[];
  /** Pre-built decks against the players' own: "prebuilt" (every seat), "own" (none) or "mixed". */
  decks: (Rate & { decks: string })[];
  /** The games that earned each feat and printed achievement: the app shows it as a share of `games`. */
  feats: { id: string; games: number }[];
}
/**
 * The devices that sent the count signal (`POST /signal`): each counts once a day, once a week, once a month and once ever. A device with the signal off is not counted, and a device whose app's storage was
 * cleared counts again as new, so `ever` is the closest figure to the devices that ever opened the app, not an exact one.
 */
/** The devices of one kind of app (phone, web or desktop) in a month or a day. */
export interface ClientCount {
  client: string;
  devices: number;
}
export interface Devices {
  ever: number;
  /** `ever` by kind of app: phone, web or desktop. */
  byClient: { client: string; ever: number }[];
  /** The devices in use each month (the current month so far), in all and by kind of app. */
  byMonth: { month: string; devices: number; byClient: ClientCount[] }[];
  /** The devices in use each day, for the last DEVICE_DAYS whole days, in all and by kind of app. */
  byDay: { day: string; devices: number; byClient: ClientCount[] }[];
}
export interface Totals {
  version: 1;
  madeAt: number;
  floor: number;
  all: Slice;
  verified: Slice;
  /** Absent in a document written before it was added. */
  devices?: Devices;
}
