// The check of the document `GET /totals` answers (stats/totals-types.ts holds its shape; the Worker wrote it, but the app reads it as input from the network, so every field it uses is checked). A document of
// another version, or one with a figure of the wrong kind, is refused whole and the Profile shows its failed line.
import { z } from "zod";

import type { Totals } from "../../../stats/totals-types.ts";

const count = z.number().int().nonnegative();
const rate = { games: count, wins: count };
const spread = z.object({ q1: z.number(), median: z.number(), q3: z.number() });
const rounds = z.object({ won: spread.optional(), lost: spread.optional() });

const slice = z.object({
  ...rate,
  byMonth: z.array(z.object({ month: z.string(), games: count })),
  bySeats: z.array(z.object({ seats: count, games: count })),
  scenarios: z.array(
    z.object({
      id: z.string(),
      ...rate,
      rounds,
      byDifficulty: z.array(z.object({ difficulty: z.string(), ...rate, rounds })),
      lossCauses: z.array(z.object({ cause: z.string(), games: count, share: z.number() })),
      endThreat: z.number().optional(),
      heroesDestroyed: z.object({ games: count, average: z.number() }).optional(),
      enemies: z.array(z.object({ name: z.string(), destroyed: count, games: count })),
      lineups: z.array(z.object({ lineup: z.string(), ...rate })),
    }),
  ),
  heroes: z.array(z.object({ code: z.string(), ...rate, bySeats: z.array(z.object({ seats: count, ...rate })) })),
  lineups: z.array(z.object({ lineup: z.string(), ...rate })),
  difficulties: z.array(z.object({ difficulty: z.string(), ...rate })),
  modeCards: z.array(z.object({ modeCard: z.string(), ...rate })),
  decks: z.array(z.object({ decks: z.string(), ...rate })),
  feats: z.array(z.object({ id: z.string(), games: count })),
});

export const totalsSchema: z.ZodType<Totals> = z.object({ version: z.literal(1), madeAt: z.number(), floor: count, all: slice, verified: slice });

/** The document, or null when `value` is not a document of version 1. */
export function readTotals(value: unknown): Totals | null {
  const parsed = totalsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
