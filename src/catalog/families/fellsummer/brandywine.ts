// The verbs, triggers and stat flags only The Brandywine Pursuit (the-brandywine-pursuit) adds to effect records. fellsummer.ts spreads them into the family's manifest; src/rules/families/fellsummer/brandywine/ runs them. A verb that pushes effects or asks a player in a
// Shadow line is flagged `runsInFrame`, one a quest card's Setup uses `setupRuns` (../../verb-flags.ts). Each entry has a comment that says what the engine does.
import { z } from "zod";

import type { VerbSchema } from "../../family-manifest.ts";
import { positiveAmountSchema } from "../../effect-schema-amount.ts";
import { when } from "../../effect-schema-conditions.ts";
import { verbFlags } from "../../verb-flags.ts";

const code = z.string().min(1);

export const VERBS = [
  // "Each player takes control of 1 copy of Makeshift Raft and places 15 resource tokens on it" (310108:A:1): one set-aside copy of `code` for each player, in that player's play area, with `tokens` resources.
  verbFlags(z.strictObject({ verb: z.literal("BrandywineTakeRafts"), code, tokens: z.number().int().positive(), ...when }), { setupRuns: "top" }),
  // "Remove X resource tokens from a Raft objective you control": the acting player's Raft (`eachSeat`: each player's; `controller`: the Raft of the source card's controller), down to 0. While Sarn Ford replaces the removal (310087:A:2) the event `brandywineRaftDamage` is announced for the player instead, with the amount.
  verbFlags(z.strictObject({ verb: z.literal("BrandywineRemoveRaftTokens"), amount: positiveAmountSchema, who: z.enum(["actor", "eachSeat", "controller"]).optional(), ...when }), { runsInFrame: true }),
  // "Until the end of the round, if any damage is dealt to the attacking enemy, an equal amount of resource tokens must be removed from a Raft objective you control" (310104:A:2): the attacking enemy is charged to the defending player's Raft.
  z.strictObject({ verb: z.literal("BrandywineChargeRaft"), ...when }),
  // Engine use, never on a record: two Sandbanks could take the progress first and the order matters, so the first player names one (310103:A:1). `rest` is where what is left goes: the quest (`questing`: from questing) or the active location.
  z.strictObject({ verb: z.literal("BrandywineSandbank"), amount: z.number().int().positive(), rest: z.enum(["quest", "questing", "location"]), ...when }),
  // A constant marker on the Raft (310085:A:1): its controller has at most as many characters and cards with one of `traits` in play as the Raft has resource tokens. The family bars a card that would break the limit and announces `brandywineOverRaft` to a player who is over it.
  z.strictObject({ verb: z.literal("BrandywineRaftLimit"), traits: z.array(z.string().min(1)).min(1), ...when }),
  // Notes until the end of the round that an active location was explored (310085:A:3, 310108:B:2), read by the condition `brandywineActiveExplored`.
  z.strictObject({ verb: z.literal("BrandywineNoteExplored"), ...when }),
  // "Flip Drogo Baggins and add him to the staging area" (310086:A:1, `to: "B"`) and "flip Drogo Baggins and take control of him" (310086:B:1, `to: "A"`): the source card turns to that side, which is a card of its own (families/fellsummer/side-b.ts); side B lies in the staging area with no controller, side A under the acting player. Its damage stays, and ready or exhausted.
  z.strictObject({ verb: z.literal("BrandywineFlip"), to: z.enum(["A", "B"]), ...when }),
  // The River location the Response answers (the event's subject) goes back into the River deck, which is shuffled (310086:A:1).
  z.strictObject({ verb: z.literal("BrandywineRiverReturn"), ...when }),
  // "Move the active location to the bottom of the River deck" (310105:A:1); nothing with no active location or one immune to card effects.
  z.strictObject({ verb: z.literal("BrandywineRiverSink"), ...when }),
  // "Remove each Raft objective from the game and discard each encounter card from play ... Shuffle ... any Brigand enemy in the victory display into the encounter deck" (310110:A:1), and the damage for each engaged Brigand discarded. Drogo, who holds `lossOnLeavingPlay`, stays.
  verbFlags(z.strictObject({ verb: z.literal("BrandywineClearForSarnFord"), ...when }), { runsInFrame: true }),
  // "Each player discards cards from the encounter deck until they discard a Brigand enemy and puts it into play engaged with them, repeating this process until each player has 3" (310110:A:1): one enemy with `trait` at a time in player order; the deck reshuffles when it runs out.
  z.strictObject({ verb: z.literal("BrandywineEngageBrigands"), trait: z.string().min(1), count: z.number().int().positive(), ...when }),
  // "Discard an Item attachment from the defending character. If you cannot, discard the defending character instead" (310100:A:2): nothing after an undefended attack. The defending player chooses the attachment.
  verbFlags(z.strictObject({ verb: z.literal("BrandywineAdderDiscard"), ...when }), { runsInFrame: true }),
] as const satisfies readonly VerbSchema[];

// `brandywineOverRaft`: a player has more characters, Item and Mount cards than the Raft holds (the Raft hears it). `brandywineRaftDamage`: a removal of raft tokens that Sarn Ford turns into damage, the event's amount.
export const TRIGGERS = ["brandywineOverRaft", "brandywineRaftDamage"] as const satisfies readonly string[];
export const FLAGS = [
  // Brawny Outlaw and its shadow card: the excess combat damage removes as many raft tokens (310098:A:1, A:2); the amount is how many times it counts.
  "brandywineExcessToRaft",
  "brandywineDamageToRaft",
  // Zealous Beaver: damage it deals to a character is canceled and that many raft tokens are removed instead (310102:A:2).
  // Enraged Swans' shadow: damage dealt to the attacking enemy removes as many raft tokens from the defending player's Raft (310104:A:2); each amount is that player's seat plus 1 (BrandywineChargeRaft).
  "brandywineDamageCostsRaft",
  // Unmapped Falls: the current quest, the main quest card or a side quest, has the Siege keyword (310095:A:1); held by the table.
  "brandywineCurrentQuestSiege",
  // Sandbank cannot become the active location, however a card would make it one (310103:A:1).
  "brandywineNeverActive",
  // Sandbank: while it is in the staging area progress goes on it before the active location (310103:A:1).
  "brandywineProgressFirst",
  // Enraged Swans: no progress on locations (310104:A:1); held by the table.
  "brandywineNoLocationProgress",
  // Sarn Ford: a removal of raft tokens is damage on a hero instead (310087:A:2); held by the table.
  "brandywineRaftBecomesDamage",
  // Battle at Sarn Ford: the resource and quest phases are skipped (310110:B:1; skipPlanning and skipTravel do the other two); held by the table.
  "brandywineSkipQuest",
  // Battle at Sarn Ford: an empty encounter deck is refilled from its discard pile in any phase (310110:B:2); held by the table.
  "brandywineReshuffle",
  "brandywineRaftInPlay",
  // A note held by the table: an active location was explored this round (BrandywineNoteExplored).
  "brandywineActiveExplored",
] as const satisfies readonly string[];
