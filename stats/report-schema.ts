// The game row (docs/plans/anonymous-statistics.md, What a game row holds) and the one check every row passes, whatever path it came by: `POST /report`, `Ingest` from the account server or, later, the multiplayer server.
// Every field is an id from the app's own lists (ids.generated.ts) or a small number; there is no free text. This file imports no Worker module, so the app's client can import it. A row has no `verified` field:
// the path decides that (store.ts).
import { z } from "zod";

import { DIFFICULTIES, ENEMY_NAMES, FEAT_IDS, HERO_CODES, LOSS_CAUSES, MODE_CARDS, SCENARIO_IDS } from "./ids.generated.ts";
import { EARLIEST_DAY, MAX_ENEMY_COUNT, MAX_ENEMY_KINDS, MAX_ENGINE_VERSION, MAX_HEROES_DESTROYED, MAX_MINUTES, MAX_ROUNDS, MAX_ROW_FEATS, MAX_SEAT_HEROES, MAX_SEATS, MAX_THREAT, MINUTES_STEP, SCORE_RANGE } from "./limits.ts";

const known = (list: ReadonlySet<string>) => z.string().refine((id) => list.has(id), "not a known id");
const count = (max: number) => z.number().int().min(0).max(max);

/** `YYYY-MM-DD` of the UTC day of `ms`. */
export const dayOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** A real calendar day as `YYYY-MM-DD`. */
const calendarDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((day) => !Number.isNaN(Date.parse(day)) && dayOf(Date.parse(day)) === day, "not a day");

/** The game row. `run` is the SHA-256 of the run's id in lowercase hex; the seats are the length of `heroes`, and `prebuilt` and `threats` hold one entry for each. */
export const gameRowSchema = z
  .strictObject({
    run: z.string().regex(/^[0-9a-f]{64}$/),
    scenarioId: known(SCENARIO_IDS),
    kind: z.enum(["campaign", "standalone"]),
    difficulty: z.enum(DIFFICULTIES),
    modeCard: z.enum(MODE_CARDS).nullable(),
    heroes: z.array(z.array(known(HERO_CODES)).min(1).max(MAX_SEAT_HEROES)).min(1).max(MAX_SEATS),
    prebuilt: z.array(z.boolean().nullable()).min(1).max(MAX_SEATS),
    result: z.enum(["won", "lost"]),
    lossCause: z.enum(LOSS_CAUSES).nullable(),
    rounds: count(MAX_ROUNDS),
    score: z.number().int().min(SCORE_RANGE.min).max(SCORE_RANGE.max).nullable(),
    threats: z.array(count(MAX_THREAT)).min(1).max(MAX_SEATS),
    minutes: count(MAX_MINUTES).refine((minutes) => minutes % MINUTES_STEP === 0, `minutes are rounded to ${MINUTES_STEP}`).nullable(),
    day: calendarDay,
    engineVersion: z.number().int().min(0).max(MAX_ENGINE_VERSION).nullable(),
    heroesDestroyed: count(MAX_HEROES_DESTROYED).optional(),
    enemiesDestroyed: z.record(known(ENEMY_NAMES), z.number().int().min(1).max(MAX_ENEMY_COUNT)).refine((counts) => Object.keys(counts).length <= MAX_ENEMY_KINDS, "too many kinds").optional(),
    feats: z.array(known(FEAT_IDS)).max(MAX_ROW_FEATS).refine((ids) => new Set(ids).size === ids.length, "a feat twice"),
  })
  .refine((row) => row.prebuilt.length === row.heroes.length && row.threats.length === row.heroes.length, "one entry for each seat")
  .refine((row) => new Set(row.heroes.flat()).size === row.heroes.flat().length, "a hero twice");

export type GameRow = z.infer<typeof gameRowSchema>;

/**
 * The row `value` holds, or null when any field is outside its list or bound, or the day is before the project's first day or later than the UTC day of `now`.
 */
export function readRow(value: unknown, now: number): GameRow | null {
  const read = gameRowSchema.safeParse(value);
  if (!read.success) return null;
  const { day } = read.data;
  return day >= EARLIEST_DAY && day <= dayOf(now) ? read.data : null;
}
