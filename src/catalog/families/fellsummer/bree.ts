// The verbs, triggers and stat flags only Strange News in Bree (strange-news-in-bree) adds to effect records. fellsummer.ts spreads them into the family's manifest; src/rules/families/fellsummer/bree/ runs them. A verb that pushes effects or asks a player in a
// Shadow line is flagged `runsInFrame`, one a quest card's Setup uses `setupRuns` (../../verb-flags.ts). Each entry has a comment that says what the engine does.
import { z } from "zod";

import type { VerbSchema } from "../../family-manifest.ts";
import { when } from "../../effect-schema-conditions.ts";
import { pickSchema } from "../../effect-schema-pick.ts";
import { verbFlags } from "../../verb-flags.ts";

export const VERBS = [
  // A constant marker on Control the Town ("After this side of Control the Town is flipped faceup, place 6 progress on it", 308023:A:1; B:1 places 4): read from the side that comes up as the card flips. The run does nothing.
  z.strictObject({ verb: z.literal("BreeTownArrives"), progress: z.number().int().positive(), ...when }),
  // A constant marker on Control the Town's Bree side ("If there are no progress tokens on this quest, flip it and Bree Crowd", 308023:A:2): the settle sweep flips the card as soon as it holds none, in the middle of an effect too. The run does nothing.
  z.strictObject({ verb: z.literal("BreeFlipWhenEmpty"), ...when }),
  // "Remove all progress from it and flip this quest and Bree Crowd" (308023:B:3): the source loses its progress and both cards turn over, the new side taking its arrival progress. Nothing while the table holds `breeTownLocked`.
  z.strictObject({ verb: z.literal("BreeFlipTown"), ...when }),
  // "The players defeat this quest" (308012:A:3): the source side quest is defeated as a full one is.
  z.strictObject({ verb: z.literal("BreeDefeatQuest"), ...when }),
  // "Each player places 1 random card from their hand under this quest" (308017:A:1): faceup, still its owner's.
  z.strictObject({ verb: z.literal("BreeStashRandom"), ...when }),
  // The picked card under the source goes back to its owner's hand (308017:A:2).
  z.strictObject({ verb: z.literal("BreeReturnStashed"), ...when }),
  // "Discard the rest" (308017:A:2): every card still under the source goes to its owner's discard pile.
  z.strictObject({ verb: z.literal("BreeDiscardStash"), ...when }),
  // "Increase the cost to play that card by 1" (308013:A:1): the actor spends 1 resource more, from a hero who could pay the card the event is about (any hero for a neutral card), choosing when more than one can.
  z.strictObject({ verb: z.literal("BreeMarketPay"), ...when }),
  // "The highest printed cost ally controlled by each player gains turncoat" (308012:A:1): the acting player's ready-for-turning allies of the highest printed cost (no cost or X counts 0); the first player picks among a tie. `seat` is the verb's own note of whose ally it asks about.
  z.strictObject({ verb: z.literal("BreeTurnCostliest"), seat: z.number().int().optional(), ...when }),
  // "Trigger the Last Gasp effect of each ... enemy" (308020:A:2, 308032:A:1): the set of enemies that match `each` and print a Last Gasp is fixed when the trigger starts (`remaining`, the verb's own note) and each resolves only while it still matches. The chooser, the first player or with `by: "actor"` the acting player, who then resolves them, picks which is next.
  z.strictObject({ verb: z.literal("BreeLastGasps"), each: pickSchema, by: z.literal("actor").optional(), remaining: z.array(z.string()).optional(), ...when }),
  // "Place X progress on Control the Town" with no "(bypassing any active location)" (308028:A:1, 308030:A:3): the active location takes what it can first, the rest goes on the Town.
  // A Shadow effect with it runs in a frame: The Prancing Pony it explores has a Forced effect that waits for a player (308021:A:2).
  verbFlags(z.strictObject({ verb: z.literal("BreePlaceOnTown"), amount: z.number().int().positive(), ...when }), { runsInFrame: true }),
] as const satisfies readonly VerbSchema[];
export const TRIGGERS = [] as const satisfies readonly string[];
// `breeTownLocked`: held by the table, Control the Town cannot be flipped (Tribute to Gaur, 308020:A:1). `breeShortfall`: held by Control the Town's Wolf-cult side, each player raises their threat by 1 when a card effect would remove more progress than is on it (308023:B:2; core/progress.ts). `breeTurnsSlain`: an ally an attack by the holder would destroy turns coat instead (308019:A:2). `breeTurnsWhenDestroyed`: the engine's mark on the ally such an attack is damaging, never a record's (rules/families/fellsummer/bree/orc-eyes.ts).
export const FLAGS = ["breeTownLocked", "breeShortfall", "breeTurnsSlain", "breeTurnsWhenDestroyed"] as const satisfies readonly string[];
