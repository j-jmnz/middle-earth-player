// The vocabulary A Long-extended Party's Children of Eorl adds to effect records (docs/scenarios/oaths-of-the-rohirrim.md, Vocabulary): the keywords Looter X and Vast, which the engine resolves from the printed keyword
// (src/rules/families/eorl), the three verbs those keywords run, and the loot piles the scenario Ambush at Erelas reads (alep.loot-piles). Rules: alep.looter-x, alep.loot-piles, alep.vast.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { positiveAmountSchema, cardRefSchema } from "../effect-schema-amount.ts";
import { when } from "../effect-schema-conditions.ts";

const VERBS = [
  // Looter X (alep.looter-x): "After you engage an enemy with the looter keyword, place a random card from your hand and the top X cards of your deck into that enemy's loot pile." The frame's source is the enemy, its actor the player it engaged.
  z.strictObject({ verb: z.literal("ResolveLooter") }),
  // Vast Travel (alep.vast): "Each player must either exhaust a Mount attachment or a hero they control." The player picks one ready card of the two kinds; the first Travel cost of a vast location runs it for each player.
  z.strictObject({ verb: z.literal("ExhaustMountOrHero") }),
  // Vast Response (alep.vast): `amount` progress goes on a vast location in play the first player chooses (the only one without a choice), one for each Mount attachment the players control.
  z.strictObject({ verb: z.literal("PlaceVastProgress"), amount: z.number().int().positive() }),
  // Adds cards to the loot pile of the card `to` names (the source by default; alep.loot-piles). `deckTop`: the top `amount` cards (1 by default) of the actor's deck, fewer from a short deck; in a Shadow line the actor is the defending player. `subject`: the card the event is
  // about, an ally in play (it leaves play first, its attachments discarded) or in its owner's discard pile. `picked`: the last picked card, in play or in a hand, discard pile or loot pile. A card put there is faceup, in no one's control, and keeps its owner (the seat it came from).
  z.strictObject({ verb: z.literal("AddToLootPile"), from: z.enum(["deckTop", "subject", "picked"]), to: cardRefSchema.optional(), amount: positiveAmountSchema.optional(), ...when }),
  // Moves loot pile cards to their owners (alep.loot-piles; the owner is the seat the card came from, whoever the holder engaged): `hand` or `discard`. `which: picked` is the last picked pile card, `pile` every card in the pile of the card `of` names (the source by default).
  z.strictObject({ verb: z.literal("MoveLoot"), to: z.enum(["hand", "discard"]), which: z.enum(["picked", "pile"]), of: cardRefSchema.optional(), ...when }),
  // The owner of the last picked pile card chooses: discard it, or play it for no cost (300087:B:2). The card goes to its owner's discard pile first, so a card that cannot be played stays discarded; a card played has its printed text again.
  z.strictObject({ verb: z.literal("PlayFromLoot"), ...when }),
  // 300028:A:1: each character, any player's, with more than 1 remaining hit point takes `amount` damage; each character not damaged this way is exhausted (the set is fixed before any damage).
  z.strictObject({ verb: z.literal("DamageOrExhaustEach"), amount: z.number().int().positive(), ...when }),
  // 300087:B:1: the enemy the answered event is about, in the staging area, makes engagement checks at once: each player from the first, whose threat reaches its engagement cost engages it (the check of an ambush enemy, dwd.ambush).
  z.strictObject({ verb: z.literal("CheckSubjectEngagement"), ...when }),
] as const;

// Heard by the Forced effect of a card that waits for Looter X: the engine resolved the keyword of the enemy, which is the event's subject; the seat is the player it engaged (a Looter enemy only).
const TRIGGERS = ["lootResolved"] as const;

export const manifest = { name: "eorl", verbs: VERBS, triggers: TRIGGERS, flags: [] } as const satisfies CatalogFamily;
