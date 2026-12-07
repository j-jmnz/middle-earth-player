// The vocabulary A Long-extended Party's Children of Eorl adds to effect records (docs/scenarios/oaths-of-the-rohirrim.md, Vocabulary): the keywords Looter X and Vast, which the engine resolves from the printed keyword
// (src/rules/families/eorl), and the three verbs those keywords run. A scenario's records never write them; the engine pushes them in a frame of its own. Rules: alep.looter-x, alep.loot-piles, alep.vast.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";

const VERBS = [
  // Looter X (alep.looter-x): "After you engage an enemy with the looter keyword, place a random card from your hand and the top X cards of your deck into that enemy's loot pile." The frame's source is the enemy, its actor the player it engaged.
  z.strictObject({ verb: z.literal("ResolveLooter") }),
  // Vast Travel (alep.vast): "Each player must either exhaust a Mount attachment or a hero they control." The player picks one ready card of the two kinds; the first Travel cost of a vast location runs it for each player.
  z.strictObject({ verb: z.literal("ExhaustMountOrHero") }),
  // Vast Response (alep.vast): `amount` progress goes on a vast location in play the first player chooses (the only one without a choice), one for each Mount attachment the players control.
  z.strictObject({ verb: z.literal("PlaceVastProgress"), amount: z.number().int().positive() }),
] as const;

export const manifest = { name: "eorl", verbs: VERBS, triggers: [], flags: [] } as const satisfies CatalogFamily;
