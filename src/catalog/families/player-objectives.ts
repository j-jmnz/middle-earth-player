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
  // A marker the engine reads (no run): "Players who opted in to this objective and cards they control ignore the following text on non-unique locations and enemies: 'immune to player card effects'; 'cannot have attachments'; 'cannot have player card attachments'; 'cannot have non-X attachments'" (310084:B:1 to B:5). playerCardEffectCanChoose and attachBlocked ask families/player-objectives/immunity.ts.
  z.strictObject({ verb: z.literal("IgnoreTextOfOthers"), ...when }),
  // "make all other players and the cards they control immune to the effects of that card" (309050:B:1): the card whose Doomed was triggered (the source of the frame the Response was used in) holds the shield for the rest of that ability (families/player-objectives/shield.ts).
  z.strictObject({ verb: z.literal("ShieldOthers"), ...when }),
] as const;

// `secrecyRaise` (on "seat:N", until the end of the game): the seat's secrecy level is 20 plus the amount ("Raise your secrecy level by 1 for the remainder of the game", 307021:B:1); read by `secrecyLevel` (families/player-objectives/secrecy.ts), the one place Secrecy asks whether a threat is low enough.
// `optedIn`: held on a player objective by each player that opted in (one modifier per seat, its amount the seat number plus 1, until the end of the game). `objectivesPlaced`: held by the table once the objectives were put into play at the end of Setup.
// `towerShield`: held on the card whose Doomed was triggered, its amount the seat that used Tower of Orthanc plus 1: the other seats, and the cards they control, are immune to that card until its ability has resolved. `doomedPending`: the Doomed X of a player card just played, waiting for the question of Tower of Orthanc (its amount X).
const FLAGS = ["optedIn", "objectivesPlaced", "secrecyRaise", "towerShield", "doomedPending"] as const;

// `doomedTriggered`: the Doomed X of a player card is about to be raised (309050:B:1). The family asks the seats that may answer it before the raise; no queued event carries it.
const TRIGGERS = ["doomedTriggered"] as const;

export const manifest = { name: "player-objectives", verbs: VERBS, triggers: TRIGGERS, flags: FLAGS } as const satisfies CatalogFamily;
