// The verbs, triggers and stat flags only Secrets of the Old Forest (secrets-of-the-old-forest) adds to effect records. fellsummer.ts spreads them into the family's manifest; src/rules/families/fellsummer/oldforest/ runs them. A verb that pushes effects or asks a player in a
// Shadow line is flagged `runsInFrame`, one a quest card's Setup uses `setupRuns` (../../verb-flags.ts). Each entry has a comment that says what the engine does.
import { z } from "zod";

import type { VerbSchema } from "../../family-manifest.ts";
import { when } from "../../effect-schema-conditions.ts";

export const VERBS = [
  // The marker of the constant "Each location card (in and out of play) also has the enemy card type" (307081:A:1): it does nothing when it runs; the mark on the printed card does it (families/fellsummer/oldforest/printed.ts).
  z.strictObject({ verb: z.literal("OldforestEnemyLocations") }),
  // The marker of the constant "gains the ability text of each `trait` card attached to her" (307080:A:2): the source's records are its own and those of each such attachment, once per copy (families/fellsummer/oldforest/gained.ts).
  z.strictObject({ verb: z.literal("OldforestGainsAttachedText"), trait: z.string().min(1) }),
  // "When a non-unique active location is explored, attach it to the set-aside `to`" (307103:B:2): the card the event is about goes from the encounter discard pile onto that card as an attachment, and with `advanceAt` attachments there the stage advances.
  z.strictObject({ verb: z.literal("OldforestAttachExplored"), to: z.string().min(1), advanceAt: z.number().int().positive(), ...when }),
  // The ally last picked leaves play and lies facedown under the source (307083:A:1), its attachments and tokens gone.
  z.strictObject({ verb: z.literal("OldforestHoldAlly"), ...when }),
  // Each card facedown under the source enters its owner's play area faceup and exhausted (the first player's for a card no player owns); with `discard`, each goes to its owner's discard pile instead (307083:A:2).
  z.strictObject({ verb: z.literal("OldforestReturnAllies"), discard: z.literal(true).optional(), ...when }),
  // "The active location makes an immediate attack against the first player" (307093:A:2), with a shadow card of its own, only for a location that is also an enemy.
  z.strictObject({ verb: z.literal("OldforestActiveAttacks"), ...when }),
] as const satisfies readonly VerbSchema[];
export const TRIGGERS = [] as const satisfies readonly string[];
// `engagedFromActive`: the location that is also an enemy may be considered engaged while it is the active location (beside `engagedWithFirst` or `engagedWithAll`; 307104:B:1, 307105:B:1). `cannotBecomeActive`: a location cannot become the active location (307092:A:2, 307095:A:2, 310103:A:1); held by the table, no location but Girdley Island can (309073:B:1). Read by core/active-bar.ts alone.
export const FLAGS = ["engagedFromActive", "cannotBecomeActive"] as const satisfies readonly string[];
