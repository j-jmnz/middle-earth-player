// The vocabulary the player cards of The Shire's Reckoning add to effect records (docs/scenarios/alep-player-cards.md, The Shire's Reckoning): Goldberry's attached Song event, Lobelia's payment, The Riddle-game and Hungry Creature.
// Simple verbs and stat flags; effect-schema-verbs.ts and effect-schema-stats.ts compose them. src/rules/families/shire/ runs them.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { when } from "../effect-schema-conditions.ts";
import { verbFlags } from "../verb-flags.ts";

const VERBS = [
  // "After you play a Song event, attach it to a Minstrel character. It counts as a Song attachment with a blank text box" (307003:A:2): the event the answered event is about, lying in the discard pile once its effects are done, is attached to the last
  // card picked (a Minstrel character). It holds the flags `countsAsSong` and `blankText` while it stays attached. Nothing happens when the event is not in the discard pile or the pick is empty.
  z.strictObject({ verb: z.literal("AttachSubjectEvent"), ...when }),
  // "Choose an attachment in your collection with the guarded (X) keyword to be the Birthday-present" (307022:A:1): the actor chooses an attachment of the card table that has a Guarded record (the app tracks no collection); it is set aside and is the picked card for the instructions after
  // it (a PutIntoPlay with `unguarded` attaches it, ignoring the keyword). Nothing happens with none.
  verbFlags(z.strictObject({ verb: z.literal("TakeGuardedFromCollection"), ...when }), { collection: "attachment" }),
  // "Search your collection for Hungry Creature and put it into play engaged with you" (307022:A:1): the last picked card, set aside, is put into play engaged with the actor, as an enemy that enters play engaged is (rr.engaged).
  z.strictObject({ verb: z.literal("EngagePickedSetAside"), ...when }),
  // "place 1 progress token / damage token on The Riddle-game" (307023:A:2): a token on the last picked card (the contract). The third of a kind announces `riddleProgressThird` or `riddleDamageThird` about the contract, which counts the progress tokens
  // its own Setup placed (307022:A:1); the contract has no hit points, so a damage token destroys nothing.
  z.strictObject({ verb: z.literal("RiddleToken"), kind: z.enum(["progress", "damage"]), ...when }),
] as const;

// `countsAsSong`: the holder, an event attached to a character, counts as an attachment with the Song trait (read with the card's own `CountsAs` records, src/rules/interpret/conditions.ts).
// `theThief`, `theBirthdayPresent`: the hero and the attachment The Riddle-game's Setup chose (307022:A:1), read by the pick filter `riddleRole`. `immuneExceptRiddleGame`: the holder is immune to every card effect except The Riddle-game's (307023:A:1).
const FLAGS = ["countsAsSong", "theThief", "theBirthdayPresent", "immuneExceptRiddleGame"] as const;

// The Riddle-game's tokens, announced about the contract.
const TRIGGERS = ["riddleProgressThird", "riddleDamageThird"] as const;

export const manifest = { name: "shire", verbs: VERBS, triggers: TRIGGERS, flags: FLAGS } as const satisfies CatalogFamily;
