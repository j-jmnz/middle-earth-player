// What a table says after the game (docs/architecture.md, Room server, After the game): how the game ended, the choice a seat made for the next game, and the thanks one seat gave the other. Both are closed values, never text: the words of a
// thanks are the app's own (`src/screens/online/after/words.ts`), the room holds ids only, and a thanks has no report, no rules sheet and no moderation (docs/online-chat-duties.md, Thanks after a game).
import { z } from "zod";

import { DifficultySchema, ScenarioIdSchema } from "./common.ts";

/** The thanks a seat gives the other after a game, in the order the result shows them. One a game for a seat; no bad mark exists. */
export const THANKS = ["goodPartner", "goodPlans", "patientTeacher"] as const;
export const ThanksSchema = z.enum(THANKS);
export type Thanks = z.infer<typeof ThanksSchema>;

/** What the seat that opened the next waiting room chose for it: the scenario, the difficulty and whether each player's device sends the deck it picked for this table. The room only keeps it for the other seat to read. */
export const NextPickSchema = z.strictObject({ scenarioId: ScenarioIdSchema, difficulty: DifficultySchema, keep: z.boolean() });
export type NextPick = z.infer<typeof NextPickSchema>;

/** The most rounds a result names: the stats server's bound for a game (stats/limits.ts, `MAX_ROUNDS`; the room server's contract test holds the two equal), far past any game. */
export const MAX_RESULT_ROUNDS = 200;

/**
 * How a game ended on a seat's device: won or lost, the closed word of a loss (`lossCauseOf`, stats/loss-cause.ts: the stats server checks it against its own list) and the round. The room keeps it for the
 * statistics only (rooms/ends.ts) and shows it to nobody.
 */
export const GameResultSchema = z.strictObject({ result: z.enum(["won", "lost"]), cause: z.string().regex(/^[a-z]{1,16}$/).nullable(), rounds: z.int().min(0).max(MAX_RESULT_ROUNDS) });
export type GameResult = z.infer<typeof GameResultSchema>;
