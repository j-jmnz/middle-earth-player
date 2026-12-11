// The vocabulary the player cards of The Shire's Reckoning add to effect records (docs/scenarios/alep-player-cards.md, The Shire's Reckoning): Goldberry's attached Song event, Lobelia's payment, The Riddle-game and Hungry Creature.
// Simple verbs and stat flags; effect-schema-verbs.ts and effect-schema-stats.ts compose them. src/rules/families/shire/ runs them.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { when } from "../effect-schema-conditions.ts";

const VERBS = [
  // "After you play a Song event, attach it to a Minstrel character. It counts as a Song attachment with a blank text box" (307003:A:2): the event the answered event is about, lying in the discard pile once its effects are done, is attached to the last
  // card picked (a Minstrel character). It holds the flags `countsAsSong` and `blankText` while it stays attached. Nothing happens when the event is not in the discard pile or the pick is empty.
  z.strictObject({ verb: z.literal("AttachSubjectEvent"), ...when }),
] as const;

// `countsAsSong`: the holder, an event attached to a character, counts as an attachment with the Song trait (read with the card's own `CountsAs` records, src/rules/interpret/conditions.ts).
const FLAGS = ["countsAsSong"] as const;

export const manifest = { name: "shire", verbs: VERBS, triggers: [], flags: FLAGS } as const satisfies CatalogFamily;
