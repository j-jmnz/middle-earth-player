// The figures of the owner's statistics page (docs/architecture.md, Statistics), worked out in the browser from the stats Worker's read (stats/owner-read.ts), so a filter changes every view at
// once with no new sign-in. Pure: owner-tabs.ts draws them, and scripts/accounts/owner-client.ts bundles both into the page's script (owner-client.generated.ts).
import type { OwnerCounter, OwnerGame } from "../stats/owner-types.ts";
import { weekOf } from "../stats/period.ts";

/** What the filter bar holds. `range` is a number of days back from the read's day, or "all". An empty field matches every game. */
export interface OwnerFilter {
  range: string;
  scenario: string;
  kind: string;
  difficulty: string;
  seats: string;
  result: string;
  verified: boolean;
}

export interface RateRow {
  key: string;
  games: number;
  wins: number;
}

/** The UTC day `n` days after `day` (before it for a negative `n`). */
export function dayShift(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** The first day a range keeps, or "" for every day. A range of 7 days ending today starts six days back. */
export function rangeStart(range: string, today: string): string {
  return range === "all" ? "" : dayShift(today, 1 - Number(range));
}

export function filterGames(games: readonly OwnerGame[], filter: OwnerFilter, today: string): OwnerGame[] {
  const from = rangeStart(filter.range, today);
  return games.filter(
    (game) =>
      game.day >= from &&
      (filter.scenario === "" || game.scenario === filter.scenario) &&
      (filter.kind === "" || game.kind === filter.kind) &&
      (filter.difficulty === "" || game.difficulty === filter.difficulty) &&
      (filter.seats === "" || String(game.seats) === filter.seats) &&
      (filter.result === "" || game.result === filter.result) &&
      (!filter.verified || game.verified),
  );
}

/** The ranges the filter bar offers. */
export const RANGES = ["7", "30", "90", "all"] as const;

/**
 * A filter read back from the browser's storage, kept only where it is still a choice: a range the bar offers, a field value some game holds, a true `verified`. Anything else, as a value an
 * older page saved or a hand-edited one, falls back to "all".
 */
export function cleanFilter(saved: unknown, games: readonly OwnerGame[]): OwnerFilter {
  const value = typeof saved === "object" && saved !== null ? (saved as Record<string, unknown>) : {};
  const field = (key: string, of: (game: OwnerGame) => string): string => {
    const one = value[key];
    return typeof one === "string" && games.some((game) => of(game) === one) ? one : "";
  };
  const range = value["range"];
  return {
    range: typeof range === "string" && (RANGES as readonly string[]).includes(range) ? range : "all",
    scenario: field("scenario", (game) => game.scenario),
    kind: field("kind", (game) => game.kind),
    difficulty: field("difficulty", (game) => game.difficulty),
    seats: field("seats", (game) => String(game.seats)),
    result: field("result", (game) => game.result),
    verified: value["verified"] === true,
  };
}

/** The games that ended from `from` to `to` days before `today`, both kept: (7, 1) is the last seven whole days. */
export function inWindow(games: readonly OwnerGame[], today: string, from: number, to: number): number {
  const first = dayShift(today, -from);
  const last = dayShift(today, -to);
  return games.filter((game) => game.day >= first && game.day <= last).length;
}

/** The counter slots of the read's day: the day before and the one before that, and the week and month the day is in with the ones before them. */
export function slotsOf(today: string): { yesterday: string; dayBefore: string; week: string; weekBefore: string; month: string; monthBefore: string } {
  const at = Date.parse(`${today}T00:00:00Z`);
  const month = today.slice(0, 7);
  const monthBefore = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1)).toISOString().slice(0, 7);
  return { yesterday: dayShift(today, -1), dayBefore: dayShift(today, -2), week: weekOf(at), weekBefore: weekOf(at - 7 * 86_400_000), month, monthBefore };
}

/** The devices a period's slot counted, or null with no counter. */
export function devicesIn(counters: readonly OwnerCounter[], period: string, slot: string): number | null {
  const kept = counters.filter((one) => one.period === period && one.slot === slot);
  return kept.length === 0 ? null : kept.reduce((sum, one) => sum + one.n, 0);
}

/** The minutes of the games that kept them. */
export function minutesOf(games: readonly OwnerGame[]): number[] {
  return games.flatMap((game) => (game.minutes === null ? [] : [game.minutes]));
}

/** The newest day of the games, or "". */
export function lastDay(games: readonly OwnerGame[]): string {
  return games.reduce((last, game) => (game.day > last ? game.day : last), "");
}

/** A number of seats as the filter and the cards name it. */
export function playersLabel(seats: string): string {
  return seats === "1" ? "Solo" : `${seats} players`;
}

/** A share as a whole percent, or null when the whole is none. */
export function percent(part: number, whole: number): number | null {
  return whole === 0 ? null : Math.round((part / whole) * 100);
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function mean(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** The games and wins of each value of `keyOf` (a game with a list counts once for each of its values), the most games first, then by key. */
export function rateRows(games: readonly OwnerGame[], keyOf: (game: OwnerGame) => string | readonly string[]): RateRow[] {
  const rows = new Map<string, RateRow>();
  for (const game of games) {
    const keys = keyOf(game);
    for (const key of typeof keys === "string" ? [keys] : keys) {
      const row = rows.get(key) ?? { key, games: 0, wins: 0 };
      row.games += 1;
      if (game.result === "won") row.wins += 1;
      rows.set(key, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.games - a.games || a.key.localeCompare(b.key));
}

/** The highest seat's threat at the end of a game. */
export function endThreat(game: OwnerGame): number {
  return Math.max(...game.threats);
}

/** The loss cause a lost game names most, or "". */
export function topCause(games: readonly OwnerGame[]): string {
  const lost = games.filter((game) => game.result === "lost" && game.lossCause !== null);
  return rateRows(lost, (game) => game.lossCause ?? "")[0]?.key ?? "";
}

export interface ScenarioRow extends RateRow {
  rounds: number | null;
  minutes: number | null;
  threat: number | null;
  cause: string;
  last: string;
  verified: number;
}

export function scenarioRows(games: readonly OwnerGame[]): ScenarioRow[] {
  return rateRows(games, (game) => game.scenario).map((row) => {
    const own = games.filter((game) => game.scenario === row.key);
    return {
      ...row,
      rounds: median(own.map((game) => game.rounds)),
      minutes: median(minutesOf(own)),
      threat: median(own.map(endThreat)),
      cause: topCause(own),
      last: lastDay(own),
      verified: own.filter((game) => game.verified).length,
    };
  });
}

/** A game's hero codes, every seat. */
export function heroesOf(game: OwnerGame): string[] {
  return game.lineups.flatMap((lineup) => lineup.split(","));
}

export interface HeroRow extends RateRow {
  solo: number;
  twoHanded: number;
  scenarios: number;
  last: string;
}

export function heroRows(games: readonly OwnerGame[]): HeroRow[] {
  return rateRows(games, heroesOf).map((row) => {
    const own = games.filter((game) => heroesOf(game).includes(row.key));
    return {
      ...row,
      solo: own.filter((game) => game.seats === 1).length,
      twoHanded: own.filter((game) => game.seats > 1).length,
      scenarios: new Set(own.map((game) => game.scenario)).size,
      last: lastDay(own),
    };
  });
}

export interface EnemyRow {
  key: string;
  destroyed: number;
  games: number;
}

export function enemyRows(games: readonly OwnerGame[]): EnemyRow[] {
  const rows = new Map<string, EnemyRow>();
  for (const game of games) {
    for (const [name, count] of game.enemies) {
      const row = rows.get(name) ?? { key: name, destroyed: 0, games: 0 };
      row.destroyed += count;
      row.games += 1;
      rows.set(name, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.destroyed - a.destroyed || a.key.localeCompare(b.key));
}

/** The games of each day from `from` to `to`, both kept, with no day missing: the bars of a chart. */
export function daySeries(games: readonly OwnerGame[], from: string, to: string): { key: string; won: number; lost: number }[] {
  const days = new Map<string, { key: string; won: number; lost: number }>();
  for (let day = from; day <= to; day = dayShift(day, 1)) days.set(day, { key: day, won: 0, lost: 0 });
  for (const game of games) {
    const row = days.get(game.day);
    if (row && game.result === "won") row.won += 1;
    else if (row) row.lost += 1;
  }
  return [...days.values()];
}

/** How many values fall in each bucket of `step` (a bucket is named by its first value), from the lowest bucket to the highest, with none missing. */
export function histogram(values: readonly number[], step: number): { key: string; n: number }[] {
  if (values.length === 0) return [];
  const low = Math.floor(Math.min(...values) / step) * step;
  const high = Math.floor(Math.max(...values) / step) * step;
  const rows: { key: string; n: number }[] = [];
  for (let start = low; start <= high; start += step) rows.push({ key: step === 1 ? String(start) : `${start}–${start + step - 1}`, n: values.filter((value) => value >= start && value < start + step).length });
  return rows;
}

/** The kinds of app the counters name, sorted. */
export function appsOf(counters: readonly OwnerCounter[]): string[] {
  return [...new Set(counters.map((one) => one.app))].sort();
}

/** The devices of each slot of a period, oldest first, in all and by kind of app (summed over the versions). */
export function deviceSeries(counters: readonly OwnerCounter[], period: string): { key: string; total: number; apps: Record<string, number> }[] {
  const slots = new Map<string, { key: string; total: number; apps: Record<string, number> }>();
  for (const one of counters.filter((counter) => counter.period === period)) {
    const slot = slots.get(one.slot) ?? { key: one.slot, total: 0, apps: {} };
    slot.total += one.n;
    slot.apps[one.app] = (slot.apps[one.app] ?? 0) + one.n;
    slots.set(one.slot, slot);
  }
  return [...slots.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/** The devices of one slot by kind of app and version, the most first. */
export function versionRows(counters: readonly OwnerCounter[], period: string, slot: string): { app: string; version: string; n: number }[] {
  return counters
    .filter((one) => one.period === period && one.slot === slot && one.n > 0)
    .map((one) => ({ app: one.app, version: one.version, n: one.n }))
    .sort((a, b) => b.n - a.n || a.app.localeCompare(b.app) || b.version.localeCompare(a.version, undefined, { numeric: true }));
}

/** The distinct values of a game field, sorted, for a filter's choices. */
export function choicesOf(games: readonly OwnerGame[], keyOf: (game: OwnerGame) => string): string[] {
  return [...new Set(games.map(keyOf))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/** One CSV field: quoted when it holds a comma, a quote or a line break. A field that starts with =, +, - or @ gets a leading quote mark, so a spreadsheet does not run it. */
export function csvField(value: string | number | boolean | null): string {
  const text = value === null ? "" : String(value);
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** The games as CSV, one line each, with the names the page shows. */
export function csvOf(games: readonly OwnerGame[], heroName: (code: string) => string, scenarioName: (id: string) => string): string {
  const head = ["day", "scenario", "kind", "difficulty", "mode card", "players", "seat 1", "seat 2", "decks", "result", "loss cause", "rounds", "score", "threat 1", "threat 2", "minutes", "engine", "heroes destroyed", "verified", "enemies", "feats"];
  const lineup = (codes: string | undefined) => (codes === undefined ? null : codes.split(",").map(heroName).join(" / "));
  const lines = games.map((game) =>
    [
      game.day,
      scenarioName(game.scenario),
      game.kind,
      game.difficulty,
      game.modeCard,
      game.seats,
      lineup(game.lineups[0]),
      lineup(game.lineups[1]),
      game.decks,
      game.result,
      game.lossCause,
      game.rounds,
      game.score,
      game.threats[0] ?? null,
      game.threats[1] ?? null,
      game.minutes,
      game.engine,
      game.heroesDestroyed,
      game.verified,
      game.enemies.map(([name, count]) => `${name} ×${count}`).join("; "),
      game.feats.join("; "),
    ]
      .map(csvField)
      .join(","),
  );
  return [head.join(","), ...lines].join("\r\n") + "\r\n";
}
