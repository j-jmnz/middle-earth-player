// The read behind the owner's statistics page (owner-types.ts): the signal's counters by kind of app and version, the newest games themselves, the newest online game ends and the totals document, none of
// it held to the floor. The account server calls it through `Ingest.ownerStats` after it checks the owner's Discord sign-in; no route of this Worker reaches it. The conditions are fixed text; the
// first day and week listed and the number of games are bound.
import type { D1Db } from "./env.ts";
import { DAY_MS, dayOf, weekOf } from "./period.ts";
import { readTotals } from "./store.ts";
import type { OwnerCounter, OwnerGame, OwnerOnline, OwnerStats } from "./owner-types.ts";
import type { Totals } from "./totals-types.ts";

/** The days and weeks of counters the page lists, and the newest games it groups in the browser. */
export const OWNER_DAYS = 90;
export const OWNER_WEEKS = 26;
export const OWNER_GAMES = 5000;

// A game's enemies and feats come in one column each, split by the ASCII unit and record separators, which no printed name or id holds.
const UNIT = "\u001f";
const RECORD = "\u001e";

const GAMES =
  "SELECT g.day, g.scenario_id, g.kind, g.difficulty, g.mode_card, g.seats, g.seat1, g.seat2, g.decks, g.result, g.loss_cause, g.rounds, g.score, g.threat1, g.threat2, g.minutes, g.engine_version, g.heroes_destroyed, g.verified," +
  ` (SELECT GROUP_CONCAT(e.name || char(31) || e.count, char(30)) FROM game_enemies e WHERE e.run = g.run) AS enemies,` +
  ` (SELECT GROUP_CONCAT(f.id, char(30)) FROM game_feats f WHERE f.run = g.run) AS feats` +
  " FROM games g ORDER BY g.day DESC, g.rowid DESC LIMIT ?";

const ONLINE = "SELECT day, scenario_id, difficulty, public, end_kind, loss_cause, rounds, minutes FROM online_games ORDER BY day DESC, rowid DESC LIMIT ?";

type GameRecord = Record<string, unknown>;

const text = (value: unknown): string => String(value);
const maybeText = (value: unknown): string | null => (value === null || value === undefined ? null : String(value));
const maybeNumber = (value: unknown): number | null => (value === null || value === undefined ? null : Number(value));
const parts = (value: unknown): string[] => (typeof value === "string" && value !== "" ? value.split(RECORD) : []);

function gameOf(row: GameRecord): OwnerGame {
  const second = maybeText(row["seat2"]);
  const threat2 = maybeNumber(row["threat2"]);
  return {
    day: text(row["day"]),
    scenario: text(row["scenario_id"]),
    kind: text(row["kind"]),
    difficulty: text(row["difficulty"]),
    modeCard: maybeText(row["mode_card"]),
    seats: Number(row["seats"]),
    lineups: second === null ? [text(row["seat1"])] : [text(row["seat1"]), second],
    decks: text(row["decks"]),
    result: text(row["result"]),
    lossCause: maybeText(row["loss_cause"]),
    rounds: Number(row["rounds"]),
    score: maybeNumber(row["score"]),
    threats: threat2 === null ? [Number(row["threat1"])] : [Number(row["threat1"]), threat2],
    minutes: maybeNumber(row["minutes"]),
    engine: maybeNumber(row["engine_version"]),
    heroesDestroyed: maybeNumber(row["heroes_destroyed"]),
    verified: Number(row["verified"]) === 1,
    enemies: parts(row["enemies"]).map((one) => {
      const [name = "", count = "0"] = one.split(UNIT);
      return [name, Number(count)];
    }),
    feats: parts(row["feats"]),
  };
}

function onlineOf(row: GameRecord): OwnerOnline {
  return {
    day: text(row["day"]),
    scenario: text(row["scenario_id"]),
    difficulty: maybeText(row["difficulty"]),
    isPublic: Number(row["public"]) === 1,
    end: text(row["end_kind"]),
    cause: maybeText(row["loss_cause"]),
    rounds: maybeNumber(row["rounds"]),
    minutes: maybeNumber(row["minutes"]),
  };
}

export async function ownerStats(db: D1Db, now: number): Promise<OwnerStats> {
  const sinceDay = dayOf(now - OWNER_DAYS * DAY_MS);
  const sinceWeek = weekOf(now - OWNER_WEEKS * 7 * DAY_MS);
  const counters = await db
    .prepare(
      "SELECT period, slot, app, version, n FROM signals WHERE (period = 'day' AND slot >= ?) OR (period = 'week' AND slot >= ?) OR period IN ('month', 'ever') ORDER BY CASE period WHEN 'day' THEN 0 WHEN 'week' THEN 1 WHEN 'month' THEN 2 ELSE 3 END, slot DESC, app, version",
    )
    .bind(sinceDay, sinceWeek)
    .all<OwnerCounter>();
  const games = await db.prepare(GAMES).bind(OWNER_GAMES).all<GameRecord>();
  const total = await db.prepare("SELECT COUNT(*) AS n FROM games").first<{ n: number }>();
  const online = await db.prepare(ONLINE).bind(OWNER_GAMES).all<GameRecord>();
  const onlineTotal = await db.prepare("SELECT COUNT(*) AS n FROM online_games").first<{ n: number }>();
  const held = await readTotals(db);
  return {
    readAt: now,
    counters: counters.results.map((row) => ({ period: row.period, slot: String(row.slot), app: String(row.app), version: String(row.version), n: Number(row.n) })),
    games: games.results.map(gameOf),
    gamesTotal: Number(total?.n ?? 0),
    online: online.results.map(onlineOf),
    onlineTotal: Number(onlineTotal?.n ?? 0),
    totals: held ? (JSON.parse(held.body) as Totals) : null,
  };
}
