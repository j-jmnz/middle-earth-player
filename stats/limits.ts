// The stats server's limits (docs/architecture.md, Statistics). Every number is here, so a change is one line and the tests read the same constants. This file holds no Worker import: the app's client
// reads it with report-schema.ts.

/** The fewest games a cell of `/totals` may rest on: a rate, an average or a share under it is left out, so no figure describes a handful of games. */
export const FLOOR = 10;
/** The most rows one `POST /report` or one `Ingest.ingest` call holds. A request over it is refused whole. */
export const MAX_BATCH = 50;
/** The largest body of `POST /report`, in bytes. A row is a few hundred bytes; the ceiling keeps a body that lies from filling memory. */
export const MAX_REPORT_BYTES = 256 * 1024;
/** The largest body of `POST /signal`, in bytes. */
export const MAX_SIGNAL_BYTES = 512;

/** The earliest day a row may name (1 January 2020, the first day of the project's data): an earlier one is refused. */
export const EARLIEST_DAY = "2020-01-01";
/** The most rounds of one game. */
export const MAX_ROUNDS = 200;
/** The highest end threat of a seat: the elimination level is 50, and a raise past it ends the game. */
export const MAX_THREAT = 100;
/** The range of a score (lower is better; a win with many dead heroes adds to it). */
export const SCORE_RANGE = { min: -200, max: 5000 } as const;
/** The longest game, in minutes of the table on screen. */
export const MAX_MINUTES = 2880;
/** The longest online game, in minutes from the deal to its end: a room is deleted 30 days after its last move, so a game can last longer than one sitting. */
export const MAX_ONLINE_MINUTES = 60 * 24 * 60;
/** Minutes are rounded to this step before they leave the device. */
export const MINUTES_STEP = 5;
/** The highest engine version a row may name. */
export const MAX_ENGINE_VERSION = 100000;
/** Seats in one game, and heroes in one seat (three, and the Ring-bearer). */
export const MAX_SEATS = 2;
export const MAX_SEAT_HEROES = 4;
/** The most heroes one game destroys. */
export const MAX_HEROES_DESTROYED = 50;
/** The most kinds of enemy one game destroys, and the most times one kind. */
export const MAX_ENEMY_KINDS = 80;
export const MAX_ENEMY_COUNT = 200;
/** The most feats and printed achievements one game earns. */
export const MAX_ROW_FEATS = 80;

/** What `/totals` lists for a group: the line-ups played most, over all scenarios and for each one, and the enemies destroyed most. */
export const TOP = { lineups: 20, scenarioLineups: 5, enemies: 5 } as const;

/** The whole days of device counts `/totals` lists, the latest first excluded (today's count is not complete). */
export const DEVICE_DAYS = 90;
/** How long a browser or the app may reuse an answer of `GET /totals`, in seconds. The document changes once a day; an hour keeps a new one from waiting long. */
export const TOTALS_MAX_AGE = 3600;
