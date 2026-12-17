// What a table says after the game (docs/architecture.md, Room server, After the game): the choice a seat made for the next game, and the thanks one seat gave the other. Both are closed values, never text: the words of a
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
