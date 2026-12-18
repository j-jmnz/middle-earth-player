// One dealt online game's end (docs/architecture.md, Statistics, Online game ends): the room server tells it once through `Ingest.recordOnline` (rooms/ends.ts), and this checks and stores it. Every field is an id
// from the app's own lists or a small number; there is no room code, account or time of day. This file imports no Worker module, so the tests read it in Node.
import { z } from "zod";

import type { D1Db } from "./env.ts";
import { DIFFICULTIES, LOSS_CAUSES, SCENARIO_IDS } from "./ids.generated.ts";
import { EARLIEST_DAY, MAX_ONLINE_MINUTES, MAX_ROUNDS, MINUTES_STEP } from "./limits.ts";
import { dayOf } from "./period.ts";

/** The ways a dealt game ends (rooms/types.ts, `END_KINDS`; scripts/rooms/contract.test.ts holds the two equal). */
export const ONLINE_ENDS = ["won", "lost", "resigned", "stopped", "taken", "ended", "abandoned"] as const;

const calendarDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((day) => !Number.isNaN(Date.parse(day)) && dayOf(Date.parse(day)) === day, "not a day");

export const onlineEndSchema = z
  .strictObject({
    day: calendarDay,
    scenarioId: z.string().refine((id) => SCENARIO_IDS.has(id), "not a known id"),
    difficulty: z.enum(DIFFICULTIES).nullable(),
    isPublic: z.boolean(),
    end: z.enum(ONLINE_ENDS),
    // A loss's word the app's list does not hold (a client of another version) is kept as not known, so the game is still counted.
    cause: z
      .string()
      .nullable()
      .transform((cause) => ((LOSS_CAUSES as readonly string[]).includes(cause ?? "") ? cause : null)),
    rounds: z.number().int().min(0).max(MAX_ROUNDS).nullable(),
    minutes: z
      .number()
      .int()
      .min(0)
      .max(MAX_ONLINE_MINUTES)
      .refine((minutes) => minutes % MINUTES_STEP === 0, `minutes are rounded to ${MINUTES_STEP}`)
      .nullable(),
  })
  // A loss's word goes with a lost game only.
  .refine((end) => end.cause === null || end.end === "lost", "a cause without a loss");

export type OnlineEnd = z.infer<typeof onlineEndSchema>;

/** The end `value` holds, or null when a field is outside its list or bound, or the day is before the project's first day or later than the UTC day of `now`. */
export function readOnlineEnd(value: unknown, now: number): OnlineEnd | null {
  const read = onlineEndSchema.safeParse(value);
  if (!read.success) return null;
  return read.data.day >= EARLIEST_DAY && read.data.day <= dayOf(now) ? read.data : null;
}

/** Checks and stores one end. `stored` is false for an end that failed the check. */
export async function recordOnline(db: D1Db, value: unknown, now: number): Promise<{ stored: boolean }> {
  const end = readOnlineEnd(value, now);
  if (!end) return { stored: false };
  await db
    .prepare("INSERT INTO online_games (day, scenario_id, difficulty, public, end_kind, loss_cause, rounds, minutes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(end.day, end.scenarioId, end.difficulty, end.isPublic ? 1 : 0, end.end, end.cause, end.rounds, end.minutes)
    .run();
  return { stored: true };
}
