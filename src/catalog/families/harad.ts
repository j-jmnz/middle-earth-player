// The vocabulary Journey to the Cross-roads adds to effect records (mec112.setup-journey-to-the-cross-roads): enemies placed facedown under The Black Gate, out of play. The Harad deck lying under The Cross-roads is
// the wilderland family's pile `harad`; the condition `facedownUnder` and the Pick filters `lowestAttack` and `lowestThreat` are in effect-schema-conditions.ts and effect-schema-pick.ts. src/rules/families/harad/ runs and reads them.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { cardRefSchema } from "../effect-schema-amount.ts";
import { when } from "../effect-schema-conditions.ts";

const VERBS = [
  // "Place each Harad enemy in the staging area facedown under The Black Gate" (144027:A:1), "place attacking enemy facedown under The Black Gate" (144037:A:2): the card (the picked card by default, `self`: the attacking enemy in an AfterAttack)
  // leaves play for the zone `under`, facedown, beneath the card in play with this code. Its attachments are discarded, its tokens go, and the card that hears "placed underneath" is told (`placedUnder`). A card not in play, or no host in play, changes nothing.
  // `afterAttack`: "place attacking enemy facedown under The Black Gate after this attack" (144039:A:2): while an attack is in progress the placement is made once it has ended, as an AfterAttack makes its instructions; with none in progress it is made at once.
  // `host: "self"` (instead of `code`): the host is the source card itself, not the first card in play with a code ("each player places an ally he controls facedown under this location", 148008:A:2); a player card placed this way is still its owner's and returns to his hand (ReturnFacedownToHands).
  z.strictObject({ verb: z.literal("PlaceFacedownUnder"), code: z.string().min(1).optional(), host: z.literal("self").optional(), target: cardRefSchema.optional(), afterAttack: z.literal(true).optional(), ...when }),
] as const;

const TRIGGERS = [] as const;

const FLAGS = [
  // On an enemy: it cannot be placed under The Black Gate ("Cannot have attachments or be placed under The Black Gate", 907103:A:1; rr.cannot): PlaceFacedownUnder leaves it where it is, in the staging area or engaged. Read by src/rules/families/harad/under.ts.
  "cannotBePlacedUnder",
] as const;

export const manifest = { name: "harad", verbs: VERBS, triggers: TRIGGERS, flags: FLAGS } as const satisfies CatalogFamily;
