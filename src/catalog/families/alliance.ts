// The vocabulary The Last Alliance (A Long-extended Party, Children of Eorl 300085; docs/scenarios/oaths-of-the-rohirrim.md, Vocabulary readings) adds to effect records: the Action that changes a card's text. The two traits the contract names are read by the pick filter `allianceTrait` and the
// condition `allianceMore` (effect-schema-pick.ts, effect-schema-conditions.ts). Simple verbs and stat flags; effect-schema-verbs.ts, effect-schema.ts and effect-schema-stats.ts compose them. src/rules/families/alliance/ runs them. The rules are the publisher's span alep.faq-300085.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { when } from "../effect-schema-conditions.ts";

const VERBS = [
  // "Replace each printed instance of A or B in that card's ability text with 'A or B' until the end of the round" (300085:B:2): the last picked card holds the mark `allianceWiden` for the round. While it does, a Trait filter or a Trait condition of that card's own records that names one of the controller's two traits also takes the other (the pick filters, the
  // hosts of an attachment played from the hand, and `hasTrait` for the words "A or B"); the traits it prints are unchanged (alep.faq-300085). The mark stays while the card moves between the zones its player can see and ends when it is shuffled into a deck.
  z.strictObject({ verb: z.literal("MarkAllianceText"), ...when }),
] as const;

// `allianceWiden`: held by a card, its amount the seat number plus 1 of the contract's controller, until the end of the round.
const FLAGS = ["allianceWiden"] as const;

export const manifest = { name: "alliance", verbs: VERBS, triggers: [], flags: FLAGS } as const satisfies CatalogFamily;
