// What the cycle's shared rules and encounter sets add to effect records (docs/scenarios/fell-summer.md): Last Gasp (alep.last-gasp) and the end of turncoat (alep.turncoat-characters). src/rules/families/fellsummer/shared/ runs them.
// A character gains turncoat with the verb TurnCharacter (../alep-standalone.ts).
import { z } from "zod";

import type { VerbSchema } from "../../family-manifest.ts";
import { cardRefSchema, positiveAmountSchema } from "../../effect-schema-amount.ts";
import { when } from "../../effect-schema-conditions.ts";
import { pickSchema } from "../../effect-schema-pick.ts";
import { verbFlags } from "../../verb-flags.ts";

export const VERBS = [
  // "Trigger the Last Gasp effect of X" (alep.last-gasp): the Last Gasp records that hear X resolve, X staying as it is. X is the card `of` names, every enemy in play that matches `each`, or, with neither, the card the player picked for DiscardForLastGasp.
  // The player engaged with X resolves it, else the first player; `by: actor` gives it to the acting player (a discarded card's effect). A Last Gasp a card gains ("Other Wolf enemies gain: Last Gasp: ...") is heard too.
  // When one or more effects were triggered, the running effect notes the option `lastGasp` (condition `optionTaken`; "If no Last Gasp effects were triggered in this way" is its `not`).
  verbFlags(z.strictObject({ verb: z.literal("TriggerLastGasp"), of: cardRefSchema.optional(), each: pickSchema.optional(), by: z.literal("actor").optional(), ...when }), { runsInFrame: true }),
  // "Discard `count` cards from the encounter deck. Choose and resolve a Last Gasp effect discarded in this way" (307040): the top cards go to the encounter discard pile; of those that print a Last Gasp the acting player chooses one (none: nothing; one: no question) and resolves it.
  verbFlags(z.strictObject({ verb: z.literal("DiscardForLastGasp"), count: positiveAmountSchema, ...when }), { runsInFrame: true }),
  // A printed character with turncoat loses it (alep.turncoat-characters): the tokens go, its owner takes it back with its attachments (the first player an objective-ally, alep.faq-turncoat-objective-allies; an eliminated owner's discard pile, alep.faq-turncoat-eliminated-owner). Nothing for a card without turncoat.
  z.strictObject({ verb: z.literal("LoseTurncoat"), of: cardRefSchema, ...when }),
] as const satisfies readonly VerbSchema[];

// `lastGasp`: a Forced effect printed "Last Gasp:" (alep.last-gasp). It hears `enemyDestroyed` (families/play/hooks.ts triggerHears): its subject is `self`, or a pick for a Last Gasp a card gives to others. The player engaged with the destroyed enemy resolves it, else the first player.
export const TRIGGERS = ["lastGasp"] as const satisfies readonly string[];
export const FLAGS = [] as const satisfies readonly string[];
