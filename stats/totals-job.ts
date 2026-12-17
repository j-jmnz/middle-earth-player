// The daily job (wrangler.toml, `triggers`): reads the games, works out the figures `GET /totals` answers and writes the one `totals` row (docs/architecture.md, Statistics). The figures
// come twice, for every game and for the verified games alone. A cell under FLOOR games is left out, so no figure describes a handful of games; the feat and printed-achievement counts are the one exception, since a count of games alone points to no hero, quest or line-up. A parent's total and its children, and the figures of all games and of the verified ones, are both published, so a cell is also left out when the difference would name a small group (floor.ts). The device counts
// come from the signal's counters (totals-devices.ts); the document holds no account count.
import type { D1Db } from "./env.ts";
import { shownChildren, unnamed, verifiedApart } from "./floor.ts";
import { FLOOR, TOP } from "./limits.ts";
import { addTo, percentile, sizeOf, spreadOf } from "./quartiles.ts";
import { writeTotals } from "./store.ts";
import { devicesOf } from "./totals-devices.ts";
import type { HeroTotals, Rate, Rounds, ScenarioTotals, Slice, Totals } from "./totals-types.ts";

type Row = Record<string, string | number | null>;

const WON = "(result = 'won')";
const round2 = (value: number): number => Math.round(value * 100) / 100;
const by = <T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> => {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
  return groups;
};
const gamesOf = (row: Row): number => Number(row["games"]);
const rate = (row: Row): Rate => ({ games: Number(row["games"]), wins: Number(row["wins"] ?? 0) });
// Line-ups are listed the same way everywhere: the most games first, then the most wins, then by their codes.
const playedOrder = (a: Rate & { lineup: string }, b: Rate & { lineup: string }): number => b.games - a.games || b.wins - a.wins || a.lineup.localeCompare(b.lineup);

const EMPTY: Slice = { games: 0, wins: 0, byMonth: [], byDay: [], bySeats: [], scenarios: [], heroes: [], lineups: [], difficulties: [], modeCards: [], kinds: [], decks: [], feats: [] };

/** The figures of every game, or of the verified games alone. The conditions are fixed text, never a value from a request. */
async function sliceOf(db: D1Db, verifiedOnly: boolean): Promise<Slice> {
  const where = verifiedOnly ? "verified = 1" : "1 = 1";
  const joined = verifiedOnly ? "g.verified = 1" : "1 = 1";
  const all = async (sql: string): Promise<Row[]> => (await db.prepare(sql).all<Row>()).results;
  const under = `HAVING games >= ${FLOOR}`;
  const total = rate((await all(`SELECT COUNT(*) AS games, SUM(${WON}) AS wins FROM games WHERE ${where}`))[0] ?? { games: 0 });

  // Rounds of won and lost games by scenario and difficulty, and the highest seat's end threat by scenario, as histograms.
  const roundRows = await all(`SELECT scenario_id AS s, difficulty AS d, result AS r, rounds AS v, COUNT(*) AS n FROM games WHERE ${where} GROUP BY 1, 2, 3, 4`);
  const threatRows = await all(`SELECT scenario_id AS s, MAX(threat1, COALESCE(threat2, 0)) AS v, COUNT(*) AS n FROM games WHERE ${where} GROUP BY 1, 2`);
  const minuteRows = await all(`SELECT scenario_id AS s, minutes AS v, COUNT(*) AS n FROM games WHERE ${where} AND minutes IS NOT NULL GROUP BY 1, 2`);
  const roundsOf = (rows: readonly Row[]): Rounds => {
    const out: Rounds = {};
    for (const result of ["won", "lost"] as const) {
      const histogram = new Map<number, number>();
      for (const row of rows) if (row["r"] === result) addTo(histogram, Number(row["v"]), Number(row["n"]));
      const spread = spreadOf(histogram, FLOOR);
      if (spread) out[result] = spread;
    }
    return out;
  };

  const scenarioRows = await all(`SELECT scenario_id AS id, COUNT(*) AS games, SUM(${WON}) AS wins, AVG(heroes_destroyed) AS lost, COUNT(heroes_destroyed) AS kept FROM games WHERE ${where} GROUP BY 1`);
  const difficultyRows = await all(`SELECT scenario_id AS id, difficulty AS d, COUNT(*) AS games, SUM(${WON}) AS wins FROM games WHERE ${where} GROUP BY 1, 2`);
  const causeRows = await all(`SELECT scenario_id AS id, loss_cause AS cause, COUNT(*) AS games FROM games WHERE ${where} AND result = 'lost' AND loss_cause IS NOT NULL GROUP BY 1, 2`);
  const enemyRows = await all(`SELECT g.scenario_id AS id, e.name AS name, SUM(e.count) AS destroyed, COUNT(*) AS games FROM game_enemies e JOIN games g ON g.run = e.run WHERE ${joined} GROUP BY 1, 2 ${under} ORDER BY destroyed DESC, name`);
  const seatLineups = `SELECT scenario_id, seat1 AS lineup, result FROM games WHERE ${where} UNION ALL SELECT scenario_id, seat2, result FROM games WHERE ${where} AND seat2 IS NOT NULL`;
  const scenarioLineupRows = await all(`SELECT scenario_id AS id, lineup, COUNT(*) AS games, SUM(${WON}) AS wins FROM (${seatLineups}) GROUP BY 1, 2 ${under}`);

  const causes = by(causeRows, (row) => String(row["id"]));
  const difficulties = by(difficultyRows, (row) => String(row["id"]));
  const rounds = by(roundRows, (row) => String(row["s"]));
  const threats = by(threatRows, (row) => String(row["s"]));
  const minutes = by(minuteRows, (row) => String(row["s"]));
  const enemies = by(enemyRows, (row) => String(row["id"]));
  const scenarioLineups = by(scenarioLineupRows, (row) => String(row["id"]));
  const scenarios: ScenarioTotals[] = shownChildren(total.games, scenarioRows, gamesOf).map((row) => {
    const id = String(row["id"]);
    const caused = causes.get(id) ?? [];
    const lostWithCause = caused.reduce((sum, one) => sum + Number(one["games"]), 0);
    const threat = new Map<number, number>();
    for (const one of threats.get(id) ?? []) addTo(threat, Number(one["v"]), Number(one["n"]));
    const endThreat = sizeOf(threat) >= FLOOR ? percentile(threat, 0.5) : null;
    const kept = Number(row["kept"]);
    const played = new Map<number, number>();
    for (const one of minutes.get(id) ?? []) addTo(played, Number(one["v"]), Number(one["n"]));
    const timed = sizeOf(played);
    const spread = unnamed(Number(row["games"]) - timed) ? spreadOf(played, FLOOR) : undefined;
    return {
      id,
      ...rate(row),
      rounds: roundsOf(rounds.get(id) ?? []),
      byDifficulty: shownChildren(Number(row["games"]), difficulties.get(id) ?? [], gamesOf).map((one) => ({ difficulty: String(one["d"]), ...rate(one), rounds: roundsOf((rounds.get(id) ?? []).filter((r) => r["d"] === one["d"])) })),
      lossCauses: lostWithCause < FLOOR ? [] : shownChildren(lostWithCause, caused, gamesOf).map((one) => ({ cause: String(one["cause"]), games: Number(one["games"]), share: round2(Number(one["games"]) / lostWithCause) })).sort((a, b) => b.games - a.games || a.cause.localeCompare(b.cause)),
      ...(endThreat === null ? {} : { endThreat }),
      ...(kept >= FLOOR && unnamed(Number(row["games"]) - kept) ? { heroesDestroyed: { games: kept, average: round2(Number(row["lost"])) } } : {}),
      ...(spread ? { minutes: { games: timed, ...spread } } : {}),
      enemies: (enemies.get(id) ?? []).slice(0, TOP.enemies).map((one) => ({ name: String(one["name"]), destroyed: Number(one["destroyed"]), games: Number(one["games"]) })),
      lineups: (scenarioLineups.get(id) ?? []).map((one) => ({ lineup: String(one["lineup"]), ...rate(one) })).sort(playedOrder).slice(0, TOP.scenarioLineups),
    };
  });

  const heroRows = await all(`SELECT h.code AS code, g.seats AS seats, COUNT(*) AS games, SUM(g.result = 'won') AS wins FROM game_heroes h JOIN games g ON g.run = h.run WHERE ${joined} GROUP BY 1, 2`);
  const heroes: HeroTotals[] = [...by(heroRows, (row) => String(row["code"]))]
    .map(([code, parts]) => {
      const games = parts.reduce((sum, one) => sum + Number(one["games"]), 0);
      const wins = parts.reduce((sum, one) => sum + Number(one["wins"]), 0);
      return { code, games, wins, bySeats: shownChildren(games, parts, gamesOf).map((one) => ({ seats: Number(one["seats"]), ...rate(one) })).sort((a, b) => a.seats - b.seats) };
    })
    .filter((hero) => hero.games >= FLOOR)
    .sort((a, b) => a.code.localeCompare(b.code));

  const lineupRows = await all(`SELECT lineup, COUNT(*) AS games, SUM(${WON}) AS wins FROM (${seatLineups}) GROUP BY 1 ${under} ORDER BY games DESC, wins DESC, lineup LIMIT ${TOP.lineups}`);
  const monthRows = await all(`SELECT substr(day, 1, 7) AS month, COUNT(*) AS games FROM games WHERE ${where} GROUP BY 1 ORDER BY 1`);
  const dayRows = await all(`SELECT day, COUNT(*) AS games FROM games WHERE ${where} GROUP BY 1 ORDER BY 1`);
  const kindRows = await all(`SELECT kind AS k, COUNT(*) AS games, SUM(${WON}) AS wins FROM games WHERE ${where} GROUP BY 1 ORDER BY 1`);
  const seatRows = await all(`SELECT seats, COUNT(*) AS games FROM games WHERE ${where} GROUP BY 1 ORDER BY 1`);
  const difficultyTotals = await all(`SELECT difficulty AS d, COUNT(*) AS games, SUM(${WON}) AS wins FROM games WHERE ${where} GROUP BY 1 ORDER BY 1`);
  const modeRows = await all(`SELECT COALESCE(mode_card, 'none') AS m, COUNT(*) AS games, SUM(${WON}) AS wins FROM games WHERE ${where} GROUP BY 1 ORDER BY 1`);
  const deckRows = await all(`SELECT decks AS d, COUNT(*) AS games, SUM(${WON}) AS wins FROM games WHERE ${where} AND decks <> 'unknown' GROUP BY 1 ORDER BY 1`);
  const featRows = await all(`SELECT f.id AS id, COUNT(*) AS games FROM game_feats f JOIN games g ON g.run = f.run WHERE ${joined} GROUP BY 1 ORDER BY games DESC, id`);
  // No floor on a feat: how many games earned it names no player, hero, quest or line-up (docs/architecture.md, Statistics).

  const byMonth = shownChildren(total.games, monthRows, gamesOf).map((row) => ({ month: String(row["month"]), games: Number(row["games"]) }));
  // A day is a child of its month: only the days of a shown month, and only as many as leave the month's other days at 0 or FLOOR games or more.
  const days = by(dayRows, (row) => String(row["day"]).slice(0, 7));
  const byDay = byMonth.flatMap((month) => shownChildren(month.games, days.get(month.month) ?? [], gamesOf).map((row) => ({ day: String(row["day"]), games: Number(row["games"]) })));

  return {
    ...total,
    byMonth,
    byDay,
    bySeats: shownChildren(total.games, seatRows, gamesOf).map((row) => ({ seats: Number(row["seats"]), games: Number(row["games"]) })),
    scenarios: scenarios.sort((a, b) => a.id.localeCompare(b.id)),
    heroes,
    lineups: lineupRows.map((row) => ({ lineup: String(row["lineup"]), ...rate(row) })),
    difficulties: shownChildren(total.games, difficultyTotals, gamesOf).map((row) => ({ difficulty: String(row["d"]), ...rate(row) })),
    modeCards: shownChildren(total.games, modeRows, gamesOf).map((row) => ({ modeCard: String(row["m"]), ...rate(row) })),
    kinds: shownChildren(total.games, kindRows, gamesOf).map((row) => ({ kind: String(row["k"]), ...rate(row) })),
    decks: shownChildren(deckRows.reduce((sum, row) => sum + gamesOf(row), 0), deckRows, gamesOf).map((row) => ({ decks: String(row["d"]), ...rate(row) })),
    feats: featRows.map((row) => ({ id: String(row["id"]), games: Number(row["games"]) })),
  };
}

/** The document for the games the database holds now. */
export async function buildTotals(db: D1Db, now: number): Promise<Totals> {
  const all = await sliceOf(db, false);
  return { version: 1, madeAt: now, floor: FLOOR, all, verified: verifiedApart(all, await sliceOf(db, true), EMPTY), devices: await devicesOf(db, now) };
}

/** The daily run: builds the document and replaces the stored one. */
export async function runTotals(db: D1Db, now: number): Promise<void> {
  await writeTotals(db, now, JSON.stringify(await buildTotals(db, now)));
}
