// The verbs, triggers and stat flags only Pies for the Party (pies-for-the-party) adds to effect records. fellsummer.ts spreads them into the family's manifest; src/rules/families/fellsummer/pies/ runs them. A verb that pushes effects or asks a player in a
// Shadow line is flagged `runsInFrame`, one a quest card's Setup uses `setupRuns` (../../verb-flags.ts). Each entry has a comment that says what the engine does.
// A Food objective (trait Food) lies in a player's play area and its resource tokens are the Food tokens (docs/scenarios/fell-summer/pies-for-the-party.md).
import { z } from "zod";

import type { VerbSchema } from "../../family-manifest.ts";
import { when } from "../../effect-schema-conditions.ts";
import { verbFlags } from "../../verb-flags.ts";

export const VERBS = [
  // The actor takes a random set-aside Food objective into play under their control with `tokens` resource tokens on it (307097:A:1). The pick is made by the game seed.
  verbFlags(z.strictObject({ verb: z.literal("PiesTakeFood"), tokens: z.number().int().positive(), ...when }), { setupRuns: "inForEachPlayer" }),
  // 1 resource token is discarded from the Food objective of the seats `who` names: `engaged` is the player the source enemy is engaged with, `each` every player, first player first. Every loss goes through here:
  // Protector of the Pies may take it on the hero (flag `piesFoodShield`), the Food's Forced effect hears it (trigger `piesFoodTaken`), and stage 2B loses the game at once (flag `piesFoodLossLoses`).
  z.strictObject({ verb: z.literal("PiesLoseFood"), who: z.enum(["actor", "each", "firstPlayer", "engaged"]), ...when }),
  // "The player with the fewest resources on their Food objective places 1 resource token on their Food objective and reveals an encounter card, until all players have `to`" (307098:A:1): the first player picks among tied players.
  verbFlags(z.strictObject({ verb: z.literal("PiesRefillFood"), to: z.number().int().positive(), ...when }), { runsInFrame: true }),
  // Two players may exchange their Food objectives, the tokens staying on each card; a single player may exchange theirs for a random set-aside one, moving all tokens (307060:A:2). The first player has the last word, or nobody exchanges.
  verbFlags(z.strictObject({ verb: z.literal("PiesExchangeFood"), ...when }), { runsInFrame: true }),
  // The top `amount` cards of the actor's deck leave the game (307056:A:1).
  z.strictObject({ verb: z.literal("PiesRemoveDeckTop"), amount: z.number().int().positive(), ...when }),
  // The source enemy attacks the first player now, as AttackFirstPlayer; if the attack deals damage, 1 token is taken from that player's Food objective and the enemy is discarded (307059:A:2).
  verbFlags(z.strictObject({ verb: z.literal("PiesAttackForFood"), ...when }), { runsInFrame: true }),
] as const satisfies readonly VerbSchema[];

// `piesFoodTaken`: a token was discarded from a Food objective; its subject is the Food and its seat the controller.
export const TRIGGERS = ["piesFoodTaken"] as const satisfies readonly string[];
// `piesFoodShield`: a hero who takes the next Food token discard instead (Protector of the Pies). `piesFoodLossLoses`: held by the table, a discarded Food token loses the game (stage 2B). `piesFoodForDamage`: an enemy whose combat damage
// `piesFoodPaid`: held by that enemy until its attack ends, once a token has replaced its damage.
// takes a Food token instead (Westfarthing Rascals). `piesNoRoadTravel`: held by the table, the Travel effects of Road locations are ignored. `attackedByDefense`, `attackedByHitPoints`: characters attacking this enemy use that printed value
// instead of their Attack (src/rules/families/attack/spectral.ts).
export const FLAGS = ["piesFoodShield", "piesFoodLossLoses", "piesFoodForDamage", "piesFoodPaid", "piesNoRoadTravel", "attackedByDefense", "attackedByHitPoints"] as const satisfies readonly string[];
