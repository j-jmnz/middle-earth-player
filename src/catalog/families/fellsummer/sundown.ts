// The verbs, triggers and stat flags only Sundown on the Shire (sundown-on-the-shire) adds to effect records. fellsummer.ts spreads them into the family's manifest; src/rules/families/fellsummer/sundown/ runs them. A verb that pushes effects or asks a player in a
// Shadow line is flagged `runsInFrame`, one a quest card's Setup uses `setupRuns` (../../verb-flags.ts). Each entry has a comment that says what the engine does.
import { z } from "zod";

import type { VerbSchema } from "../../family-manifest.ts";
import { when } from "../../effect-schema-conditions.ts";
import { verbFlags } from "../../verb-flags.ts";

export const VERBS = [
  // Setup: "Create the Wolf deck" (alep.wolf-deck): each non-unique Wolf enemy set aside goes to the Wolf deck, which is shuffled. `seatedRows`: the scenario picks across the players (its Chickens and Wolves, 307077:A:2, 307079:A:1), so a sheet names the owner on each row (families/encounter/seated.ts).
  verbFlags(z.strictObject({ verb: z.literal("SundownBuildWolfDeck"), seatedRows: z.literal(true).optional(), ...when }), { setupRuns: "top" }),
  // "Reveal a card from the Wolf deck" (alep.wolf-deck): the top card is revealed by the acting player, and with `engage` it engages him instead of joining the staging area. It is not revealed from the encounter deck. The Wolf deck and its discard pile
  // both empty: the first player chooses 1 character in play, which is discarded. `refused`: engine use, the character chosen then.
  verbFlags(z.strictObject({ verb: z.literal("SundownRevealWolf"), engage: z.literal(true).optional(), ...when }), { runsInFrame: true }),
  // "Discard the top card of the Wolf deck. If it is a Savage Pup, put it into play engaged with you" (307068:A:2): `engage` is the title that engages the acting player.
  z.strictObject({ verb: z.literal("SundownDiscardWolfTop"), engage: z.string().min(1), ...when }),
  // Setup: "Each player takes control of a random Chicken objective" (307099:A:1): one of the set aside Chickens, drawn with the game's seed, goes to the acting player; Duchess asks him for a hero. `card`: engine use, the Chicken drawn while he chooses.
  verbFlags(z.strictObject({ verb: z.literal("SundownTakeChicken"), card: z.string().min(1).optional(), ...when }), { setupRuns: "inForEachPlayer", runsInFrame: true }),
  // "Each player may trade their Chicken objective for another (either in play or set aside)" (307099:A:1): the acting player chooses a set aside Chicken, another player's (the two are swapped) or none. No card leaves play. `card`, `held`: engine use.
  verbFlags(z.strictObject({ verb: z.literal("SundownTradeChicken"), card: z.string().min(1).optional(), held: z.string().min(1).optional(), ...when }), { setupRuns: "inForEachPlayer", runsInFrame: true }),
  // "Put a card in their hand into play" (307099:A:1): the acting player chooses any card of their hand that can enter play (an ally, an attachment with a legal host, a side quest) or none; it is put into play, not played.
  verbFlags(z.strictObject({ verb: z.literal("SundownPutFromHand"), ...when }), { setupRuns: "inForEachPlayer", runsInFrame: true }),
  // "Flip Morning to Midday" (307099:A:1): the Time objective in play flips to its other side, with `tokens` resource tokens placed on it.
  z.strictObject({ verb: z.literal("SundownFlipTime"), tokens: z.number().int().positive().optional(), ...when }),
  // "Trigger the Forced effect on the Time objective as if it were the end of the round" (307074:A:1): the end-of-round Forced record of the Time objective's current side resolves.
  verbFlags(z.strictObject({ verb: z.literal("SundownTriggerTime"), ...when }), { runsInFrame: true }),
  // "Trigger all Fowl effects" (307065, 307066): each Chicken in play with a Fowl effect resolves it, its controller acting, one at a time in the order the first player chooses. `remaining`: engine use, the Chickens left.
  verbFlags(z.strictObject({ verb: z.literal("SundownTriggerFowl"), remaining: z.array(z.string().min(1)).optional(), ...when }), { runsInFrame: true }),
] as const satisfies readonly VerbSchema[];
// `fowl`: the effect that follows the Fowl keyword of a Chicken; never announced, `SundownTriggerFowl` resolves it.
export const TRIGGERS = ["fowl"] as const satisfies readonly string[];
// `sundownWolfReveals` (table): a card that would be revealed from the encounter deck is revealed from the Wolf deck instead (307075:A:1, 307102:B:1). `sundownDamageToChicken` (an enemy): its attack damage goes to the defending player's Chicken (307073:A:1).
// `sundownChicken` (a Chicken objective): the card that takes it. `sundownChickenDefenders` (an enemy): only Chicken characters defend against it (307072:A:2). `sundownPackArrived` (Packleader): it arrived in this quest phase and makes no attack at its end (alep.errata.307101).
// `showsConsidered` (an enemy): the table writes the "Engaged" chip on it while it is considered engaged with some seats (play/readouts/haradrim/serpent.ts).
export const FLAGS = ["sundownWolfReveals", "sundownDamageToChicken", "sundownChicken", "sundownChickenDefenders", "sundownPackArrived", "showsConsidered"] as const satisfies readonly string[];
