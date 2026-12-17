// The vocabulary of the stages of The Siege of Erebor (docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md, Readings): the stages in a line from west to east, each with a main quest, a staging area and an active location. Rules: alep.multiple-stages, alep.west-and-east,
// alep.moves-west-or-east, alep.revealing-the-siege-of-erebor, alep.abandoning-a-main-quest. The alep-standalone family spreads these lists into its own; src/rules/families/alep-standalone/siege/ runs and reads them.
import { z } from "zod";

import { positiveAmountSchema } from "../../effect-schema-amount.ts";
import { when } from "../../effect-schema-conditions.ts";
import { verbFlags } from "../../verb-flags.ts";

const code = z.string().min(1);
// Which main quest: that of the stage of the card whose effect it is (`this`), the eastmost, each in turn from the west, the one with a code, the one the acting player chooses (`chosen`), or that of the stage the acting player is at (`actor`: "your stage's main quest").
const stageRef = z.union([z.enum(["this", "eastmost", "each", "chosen", "actor"]), z.strictObject({ code })]);

export const SIEGE_VERBS = [
  // "Create 4 stages from right (east) to left (west) ... Assign the main quest cards 2A, 3A, 4A and 5A to the stages from east to west ... Resolve the when revealed effects on quest cards 2A, 3A, 4A and 5A, in that order, and then turn them over" (502001:A:1): the four stages are built from the quest pile.
  verbFlags(z.strictObject({ verb: z.literal("BuildStages"), ...when }), { setupRuns: "top" }),
  // "Put Hold the North and Eastern Assault into play in their own area, outside of the 4 stages" (502002:A:1): the set-aside card with the code lies faceup outside the stages, where it hears the whole table; with `flipOnEasy` it shows its side B in a game on Easy.
  z.strictObject({ verb: z.literal("PutOutsideStages"), code, flipOnEasy: z.literal(true).optional(), ...when }),
  // "Deal 1 damage to the main quest" and its kin: the damage goes to the main quest `quest` names; it is damage like any other (it can be canceled, and a main quest that cannot take damage takes none). The state check of Eastern Assault hears it after the Responses.
  verbFlags(z.strictObject({ verb: z.literal("DamageMainQuest"), amount: positiveAmountSchema, quest: stageRef, ...when }), { runsInFrame: true }),
  // "Heal 1 damage from the main quest": damage comes off the main quest `quest` names. The three verbs that can ask the acting player for a main quest (`chosen`, `anywhere`) run in a frame as a Shadow effect's top-level verb: only a frame holds the question (502018:A:3).
  verbFlags(z.strictObject({ verb: z.literal("HealMainQuest"), amount: positiveAmountSchema, quest: stageRef, ...when }), { runsInFrame: true }),
  // "Deal 3 damage among main quests in play (spread as evenly as possible). At least 1 damage must be assigned to the eastmost main quest" (502029:A:1, 502022:A:2): `eastmostAtLeast`; the acting player chooses where what is left goes. `anywhere`: no even share, the acting player chooses the quest for each point ("deal 2 damage among main quests in play", 502022:A:2). `taken` is engine use.
  verbFlags(z.strictObject({ verb: z.literal("SpreadMainQuestDamage"), amount: z.number().int().positive(), eastmostAtLeast: z.number().int().positive().optional(), taken: z.array(z.number().int().min(0)).optional(), anywhere: z.literal(true).optional(), ...when }), { runsInFrame: true }),
  // "Deal damage to each stage's main quest (from west to east) equal to the number of enemies in that stage's staging area" (502006:A:1).
  z.strictObject({ verb: z.literal("DamageByEnemies"), ...when }),
  // "Abandon it" (502007:A:2): the six steps of alep.abandoning-a-main-quest for the main quest `quest` names (`subject`: the one the answered event is about).
  z.strictObject({ verb: z.literal("AbandonMainQuest"), quest: z.union([z.literal("subject"), stageRef]), ...when }),
  // "Moves west" or "moves east" (alep.moves-west-or-east): `card` (the source by default, the attacking enemy or the picked card) is added to the nearest staging area in play on that side of its stage; at the end of the line nothing happens.
  z.strictObject({ verb: z.literal("MoveWestOrEast"), direction: z.enum(["west", "east"]), card: z.enum(["self", "attacker", "picked"]).optional(), ...when }),
  // "Starting with the westmost quest stage, the enemy in each staging area with the lowest engagement cost moves west" (502030:A:1): the first player chooses among a tie. `from` is engine use.
  z.strictObject({ verb: z.literal("MoveLowestWest"), from: z.number().int().min(0).optional(), ...when }),
  // "The Riverlands cannot take damage until the beginning of the next round" (502017:A:2): the main quest takes no damage until the players choose their stages in the next round.
  z.strictObject({ verb: z.literal("BarMainQuestDamage"), quest: stageRef, ...when }),
  // "Place 1 resource token on Dale. The next time Dale would take damage, remove that resource token to decrease the damage dealt to Dale by 1" (502024:A:1): the main quest holds one token; each point of damage it would take costs the token (resourceShield).
  z.strictObject({ verb: z.literal("ShieldMainQuest"), quest: stageRef, ...when }),
  // "Attach it to Erebor" (502026:A:1) and "Attach Focused Onslaught to the eastmost main quest without a copy of Focused Onslaught attached" (502032:A:2): the source attaches to the main quest `quest` names; `withoutCopy` takes the eastmost stage whose main quest holds no copy of the source's title (none: the source stays where it is).
  z.strictObject({ verb: z.literal("AttachToMainQuest"), quest: stageRef, withoutCopy: z.literal(true).optional(), ...when }),
  // "Add that enemy to either Erebor's staging area or Dale's staging area" (502028:A:1) and "add it to the eastmost staging area" (502012:A:2): the card (the source, or the card the last Pick chose) is added to the staging area of the stage `quest` names, not revealed.
  z.strictObject({ verb: z.literal("AddToStage"), card: z.enum(["self", "picked"]), quest: stageRef, ...when }),
  // The choice of a stage at the beginning of a round (engine use; families/alep-standalone/siege/choose.ts): the acting player is at the stage `stage` (its place in the line, west to east from 0).
  z.strictObject({ verb: z.literal("SetStage"), stage: z.number().int().min(0) }),
] as const;

export const SIEGE_TRIGGERS = [
  // Heard by every card (the event is about no card): a main quest took damage (subject: the main quest card, `amount`); Eastern Assault's state check hears it once the Responses to the damage are done.
  "mainQuestDamaged",
  // The main quest card (subject, cardId) was abandoned and lies in the victory display: its Forced effect is heard from there.
  "mainQuestAbandoned",
  // Hold the North (cardId) holds 8 progress tokens and fewer enemies are in play than stages (the settle sweep tells it; the record of 502006:A:2 wins the game).
  "holdTheNorthHeld",
] as const;
