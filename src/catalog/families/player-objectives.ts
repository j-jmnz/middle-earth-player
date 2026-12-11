// The vocabulary the Player Objective cards of A Long-extended Party add to effect records (Keep It Secret, Rods of the Five, Tower of Orthanc, Masters of the Forest): opting in at the end of Setup and the draw that follows it.
// Simple verbs and stat flags; effect-schema-verbs.ts, effect-schema.ts and effect-schema-stats.ts compose them. src/rules/families/player-objectives/ runs them. The rules are the publisher's FAQ span alep.faq-player-objectives and the reading in docs/scenarios/alep-player-cards.md, Card types
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { when } from "../effect-schema-conditions.ts";

const VERBS = [
  // "to opt in" (Setup of a player objective): the acting player opts in to the source objective. The cost the card prints (a threat token placed on the card, a threat raise) is the instruction before it in the same Choose option. Read by the condition `optedIn` and by the bar on a side B ability (families/player-objectives/opt-in.ts).
  z.strictObject({ verb: z.literal("OptIn"), ...when }),
  // "Each player that opted in draws 1 card for each other player that opted in" (310084:A:1): the acting player, when opted in to the source objective, draws one card for each other player that did. A player that did not opt in draws nothing.
  z.strictObject({ verb: z.literal("DrawForOptedIn"), ...when }),
] as const;

// `secrecyRaise` (on "seat:N", until the end of the game): the seat's secrecy level is 20 plus the amount ("Raise your secrecy level by 1 for the remainder of the game", 307021:B:1); read by `secrecyLevel` (families/player-objectives/secrecy.ts), the one place Secrecy asks whether a threat is low enough.
// `optedIn`: held on a player objective by each player that opted in (one modifier per seat, its amount the seat number plus 1, until the end of the game). `objectivesPlaced`: held by the table once the objectives were put into play at the end of Setup.
const FLAGS = ["optedIn", "objectivesPlaced", "secrecyRaise"] as const;

export const manifest = { name: "player-objectives", verbs: VERBS, triggers: [], flags: FLAGS } as const satisfies CatalogFamily;
