// Stat modifiers in effect records: what a modifier changes, how long it lasts, and the ModifyStat instruction.
import { z } from "zod";

import { amountSchema } from "./effect-schema-amount.ts";
import { when } from "./effect-schema-conditions.ts";
import { pickSchema } from "./effect-schema-pick.ts";
import { FAMILY_FLAGS } from "./families/index.ts";


// `whileSourceInVictory`: a constant that works from the victory display ("While Weathertop is in the victory display",
// 141046:A:2). The engine writes it; a record names `whileSourceInPlay`. `endOfCombat`: until the combat phase ends (143061:A:2). `endOfGame`: "for the rest of the game", whatever happens to the source
// (the engine writes it; no expiry boundary ends it). `whileSourceActive`: while the source location is an active location ("cannot ready while The First Forge is the active location", 19122:A:2).
export const modifierUntilSchema = z.enum(["endOfPhase", "endOfRound", "endOfCombat", "endOfQuestPhase", "endOfAttack", "whileSourceInPlay", "whileSourceActive", "whileSourceInVictory", "endOfGame"]);

// Stats on a card, plus Hide numbers held by a seat or the table, and a flag that bars an enemy's attack.
export const modifierStatSchema = z.enum([
  "willpower",
  "attack",
  "defense",
  "threat",
  "questPoints",
  "engagementCost",
  "hideValue",
  "hideThreat",
  "hideWillpower",
  "cannotAttack",
  // Hit points: the printed health plus modifiers. A character with damage at or above it is destroyed.
  "hitPoints",
  // Flags, like cannotAttack: the holder takes no damage at all (141048:A:1), no damage but combat damage (141070:A:2),
  // cannot be engaged by any means (141048:A:1), or cannot be optionally engaged (141051:A:1, 141052:A:1).
  "cannotTakeDamage",
  "cannotTakeNonCombatDamage",
  "cannotBeEngaged",
  "cannotBeOptionallyEngaged",
  // Flags a player card gives or takes away. A keyword gained ("Attached hero gains sentinel"); a character that does not
  // exhaust to commit to the quest, to attack or to defend; one that cannot commit to the quest or defend (cannotAttack bars
  // its attacks too); one that cannot have attachments; one that does not ready in the refresh phase; a card in the staging
  // area that does not contribute its Threat; an enemy that does not make engagement checks.
  "sentinel",
  "ranged",
  "noExhaustQuest",
  "noExhaustAttack",
  "noExhaustDefend",
  "cannotQuest",
  "cannotDefend",
  "cannotHaveAttachments",
  "cannotHaveRestricted",
  "doesNotReady",
  "noThreatContribution",
  "noEngagementChecks",
  // The table holds it: no engagement check is made during the encounter phase (Anduin Passage); an Ambush check in the quest phase still is.
  "noEncounterEngagementChecks",
  // Numbers a seat or a hero holds: cards drawn beyond the one in the resource phase (on "seat:N"), resources a hero
  // collects beyond the one, restricted attachments a character may have beyond two.
  "extraDraw",
  // A character that may take the damage of an undefended attack against its controller, as a hero would.
  "takesUndefendedDamage",
  "extraResource",
  "extraRestricted",
  // The flags each mechanic family adds (src/catalog/families).
  ...FAMILY_FLAGS,
]);

export const modifyStatSchema = z.strictObject({
  verb: z.literal("ModifyStat"),
  stat: modifierStatSchema,
  // On a constant `blankText` over every attachment: it also reaches an attachment as it would enter play (families/attachments/entering.ts, rr.blank).
  entering: z.literal(true).optional(),
  // A number, or one the engine reads ("+1 Attack for each enemy engaged with you"): when the effect resolves for a lasting
  // effect, each time the constant records are rebuilt for a constant.
  amount: amountSchema,
  until: modifierUntilSchema,
  // Whose stat changes. The default is the source card. `attacker` is the enemy in the attack in progress.
  // `host` is the card the source is attached to. `table` is every seat. `engagedSeat` is the seat the
  // source is engaged with. `eachSeat` is one holder per living seat.
  // `heroes`, `hobbitCharacters` and `enemies` are every such card in play, for a constant effect. A Hide number
  // held by the table or a seat is read through `per`.
  // `picked` is the card the last Pick chose, `pickedPlayerCharacters` every character the picked player controls, `ownHeroes`
  // every hero the actor controls: all fixed when the effect resolves.
  // `defender` is the character defending the attack in progress (141052:A:2). `allies` is every ally in play (`characters`, every hero and ally): from an
  // encounter card's lasting effect it also holds for those that enter play later (rr.lasting-effects, 141071:A:1, 19020:A:2).
  // `ownCharacters` is every character the actor controls, now and entering play later (an encounter card's lasting effect, 145028:A:2). `engagedSeatCharacters` is every character of the player the source is engaged with (141050:A:2). `subject` is the card
  // the event a Response answers was about. `actorSeat` and `pickedSeat` hold a seat number (extraDraw). `other` is the second card
  // the answered event names (the enemy a character defends against or attacks), `pickedPlayerHeroes` every hero the picked
  // player controls, fixed when the effect resolves. `currentQuest` is the quest card being attempted now (it keeps the change if
  // another stage replaces it later in the phase). `stagingCards` is every enemy and location in the staging area, now and arriving later: an encounter card's lasting effect (rr.lasting-effects, 19167:A:1); with `trait`, only those with the Trait (145040:A:2). `stagingLocations` is every location in the staging area, now and arriving later (906807:A:1); `damagedStagingLocations` is every damaged one, now and when damaged later, a healed one dropping out (903506:A:1). `locationsInPlay` (with `trait`, or every location in play without it, 500033:A:2) is every location in play, in the staging area or active, with the Trait, now and arriving later (900707:A:2). `questingCharacters` is every character committed to the quest, now and committing later in the phase: an encounter card's lasting effect, recalculated as characters commit (faq.lasting-effects; "Each questing character gets -1 Willpower until the end of the phase", 04022:A:1).
  // `playerAttachments` is every attachment a player controls, wherever attached, now and entering play later while the effect lasts: an encounter card's lasting effect (faq.lasting-effects, 303093:A:1); an encounter attachment is not held.
  // `engagedEnemies` is every enemy engaged with the actor, now and engaging later in the phase (an encounter card's lasting effect, 903107:A:2).
  // `areaStage` is the quest stage of the staging area the source lies in once stages are separate, the current quest before: a location's "this quest stage" (906604:A:1).
  target: z
    .enum(["self", "attacker", "host", "table", "engagedSeat", "eachSeat", "heroes", "hobbitCharacters", "enemies", "picked", "pickedPlayerCharacters", "ownHeroes", "defender", "allies", "characters", "everyHero", "ownCharacters", "engagedSeatCharacters", "subject", "actorSeat", "pickedSeat", "other", "pickedPlayerHeroes", "currentQuest", "stormcaller", "stagingCards", "stagingLocations", "damagedCharacters", "locationsInPlay", "questingCharacters", "areaStage", "engagedEnemies", "damagedStagingLocations", "playerAttachments"])
    .optional(),
  // Only holders with this trait ("Spy enemies get +1 Threat", 141047:A:1).
  trait: z.string().min(1).optional(),
  // The amount is multiplied by the number of cards attached to each holder that match this filter ("+1 Willpower for each restricted
  // attachment on it"): read for a constant each time its records are rebuilt (constants.ts).
  eachAttached: pickSchema.optional(),
  // Every card that matches, from the source controller's side, instead of `target` ("Each Outlands character you control
  // gets +1 Attack", "Each enemy engaged with you gets -1 Defense"): read when the effect resolves, or for a constant each time
  // its records are rebuilt.
  holders: pickSchema.optional(),
  // The amount, once read, is taken away instead of added ("gets -5 engagement cost for each enemy in the staging area", 142026:A:2): a
  // read amount is never below 0, so the sign is given here.
  subtract: z.boolean().optional(),
  // The amount is multiplied by the resource tokens on each holder ("Each Goblin enemy gets +1 Attack for each resource on it", 901105:A:1): read for a constant each time its records are rebuilt (rules/interpret/constants.ts); a holder with none gets nothing.
  eachResource: z.literal(true).optional(),
  // "This ability does not stack with other copies of ~" (901105:A:1, 901108:A:1): of the copies of the card in play only the first (the oldest) gives the modifier, so it goes on while one copy remains.
  doesNotStack: z.literal(true).optional(),
  // Multiplies the amount by this count when the stat is read. `hobbitHero` is the Hobbit heroes the source's controller has.
  per: z.enum(["committed", "ally", "hobbitHero", "x"]).optional(),
  ...when,
});

