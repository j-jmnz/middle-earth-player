// Rules: rr.effects (data/rules/entries.json). The conditions that read the round's and the table's progress, the players' hands and the scenario families' own state (circuits, captives, Gollum's guard, poison),
// split from effect-schema-conditions.ts, whose atom union spreads them.
import { z } from "zod";
import { FELL_CONDITIONS } from "./families/fellsummer/names.ts";

export const tableAtomSchema = z.discriminatedUnion("kind", [
  // The sole attacker: exactly one character was declared as an attacker in the attack in progress ("declared as the only attacker", 143015:A:3; rr.step-6-8b). Read by the attack family.
  // The encounter deck placed at least 1 progress on the current quest stage itself as the result of questing, in the quest resolution just made (the Defense keyword, mec112.defense):
  // progress the active location took does not count (143074:B:2). False while no quest has resolved under Defense. Read by the fortress family.
  z.strictObject({ kind: z.literal("encounterPlacedOnStage") }),
  // Some living player has no enemy engaged with them ("if any player is not engaged with an enemy", 143041:A:1). Read by the fortress family.
  z.strictObject({ kind: z.literal("playerUnengaged") }),
  // The main quest card has been in play for the whole of the current round: it was in play from Setup or from an earlier round, not revealed in this one ("if the main quest has been in play the entire round", 16014:A:2). Read by the haradrim family.
  z.strictObject({ kind: z.literal("stageInPlayWholeRound") }),
  // A location was explored this round, active or in the staging area ("+2 Attack instead if a location was explored this round", 17017:A:2); false unless the table holds the flag `noteExplored`. Read by the haradrim family.
  z.strictObject({ kind: z.literal("locationExploredThisRound") }),
  // The player (the actor) raised their threat this round ("+2 Attack instead if you raised your threat this round", 21048:A:2); false unless the table holds the flag `noteThreatRaised`. Read by the mordor family.
  z.strictObject({ kind: z.literal("raisedThreatThisRound") }),
  // The players control more locations than the staging area holds, the active location not counted ("more locations under the players' control than in the staging area", 22025:B:3, 22026:B:2). Read by the mordor family.
  z.strictObject({ kind: z.literal("controlsOutnumberStaging") }),
  // The source, an enemy in the staging area that holds `engagedByCost`, is considered engaged with each living player now ("City Guard ... is considered to be engaged with each player whose threat is equal to or higher than its engagement cost", 22037:A:3). Read by the mordor family.
  // The players' main quest stage and the Orcs' stage have the same number (`sameStage`), or not (`differentStage`): "While the players are not at the same stage as the Orcs" (17040:A:1; hrd.orcs-area-different-stage); `at`: the Orcs' stage has this number ("if Uruk Chieftain is at stage 2D", 17049:B:2). False in a game with no Orcs' area. Read by the haradrim family.
  z.strictObject({ kind: z.literal("orcsStage"), is: z.enum(["sameStage", "differentStage"]).optional(), at: z.number().int().positive().optional() }),
  z.strictObject({ kind: z.literal("circuit"), is: z.enum(["ahead", "sameStage", "racePassed", "raceFailed"]) }), // Challenge of the Wainriders (vom.the-circuit): The Challengers is ahead of The Wainriders, at their stage, or the last racing test passed or failed. Read by the mordor family.
  // The active location prints a Wizardry line ("If no Wizardry effect is triggered this way", 143062:A:1, read with `not`; false with no active location). Read by the wizardry family.
  z.strictObject({ kind: z.literal("hasWizardry") }),
  // The player guarding Gollum may choose a new player now: no card says the guard cannot change and another player is still in the game ("must choose a new player to guard Gollum, if able", 02135:A:1; the option is offered only then, rr.effects). Read by the guardian family.
  z.strictObject({ kind: z.literal("guardianCanChange") }),
  // Progress was placed on the current quest card itself this phase, the overflow of an explored active location included ("if no progress was placed on the current quest this phase", 900501:A:4, `is: false`); read from the note the table's `noteQuestProgress` flag keeps (src/rules/families/wizardry/progress.ts).
  // `min`: and at least that much progress was noted in all ("if 10 or more progress was placed here this phase", 51108:B:3, docs/scenarios/standalone-scenarios/the-woodland-realm.md, The Woodland Realm, reading 14).
  z.strictObject({ kind: z.literal("questProgressNoted"), is: z.boolean(), min: z.number().int().positive().optional() }),
  z.strictObject({ kind: z.literal("soleAttacker") }),
  // The threat of the player an enemy is engaged with is higher than its engagement cost ("While the engaged player's threat is higher than Feather-capped Shirriff's engagement cost", 500023:A:2); `of` the source enemy (`self`) or the attacking enemy (`attacker`, a Shadow effect, 500034:A:2). Read by the alep-standalone family.
  z.strictObject({ kind: z.literal("threatAboveEngagement"), of: z.enum(["self", "attacker"]) }),
  // The Middle-earth Map of The Nine are Abroad (alep.middle-earth-map; families/alep-standalone/regions/hooks.ts): the group's current region is the Region card with the `code` or prints the `trait`; the move the answered event announces (`groupMoved`) lies between the two regions the source lies
  // between, in either direction ("After your group moves between Eriador and Mirkwood", 501016:A:3); the game plays on Easy (alep.modes-the-nine-are-abroad).
  z.strictObject({ kind: z.literal("currentRegionIs"), code: z.string().min(1).optional(), trait: z.string().min(1).optional() }),
  z.strictObject({ kind: z.literal("movedBetween") }),
  z.strictObject({ kind: z.literal("mapEasy") }),
  // The stages of The Siege of Erebor (alep.multiple-stages; families/alep-standalone/siege/hooks.ts): `easy` the game plays on Easy; `onlyErebor` Erebor is the only main quest in play; `fewerEnemiesThanStages` fewer enemies are in play than stages (the win of Hold the North);
  // `questedHere` the event is a player of the source's stage that quested (heard once for each stage, by its lowest seat); `damageAtLeast` the main quest the event is about holds `base` + `perPlayer` for each player in the game; `subjectHere` the answered event's card lies at the source's stage;
  // `damageToHere` the event is damage to the main quest at the source's stage; `noEnemiesEastmost` no enemy lies in the staging area of the eastmost stage; `selfDamageAtLeast` the source holds `base` damage or more; `westOfHere` a stage is in play west of the stage of the source (of the attacking enemy with `card`); `eastOfHere` one is in play east of it; `damagedHere` the main quest at the stage of the source holds damage; `stageInPlay` the main quest with the `code` is in play; `actorHere` the player who triggers an `anyPlayer` record is at the stage of the source (the trigger bar of the family reads it, the condition itself holds).
  z.strictObject({ kind: z.literal("siege"), is: z.enum(["easy", "onlyErebor", "fewerEnemiesThanStages", "questedHere", "damageAtLeast", "subjectHere", "damageToHere", "noEnemiesEastmost", "selfDamageAtLeast", "westOfHere", "eastOfHere", "damagedHere", "stageInPlay", "actorHere"]), base: z.number().int().min(0).optional(), perPlayer: z.number().int().min(0).optional(), code: z.string().min(1).optional(), card: z.literal("attacker").optional() }),
  // The current region holds at least one resource token (the Dúnedain Tracker's action has something to move, 501015:A:3); the source enemy holds a shadow card with a shadow effect, dealt this attack (Pursuing Wargs, 501028:A:2).
  // The Hobbit (alep.the-hobbit-letter-b; families/alep-standalone/hobbit/hooks.ts): `riddleDeck` the Riddle Deck is still in the game, `riddleCards` and holds a card; `boonsAtLeast` B is `min` or more; `progressAtLeast` the main quest holds `min` progress or more (an option that removes progress is chosen only then), `boonsBelow` B is below `min`; `lowProgress` the main quest holds fewer progress than twice the characters in play (503003:B:2); `allUnique` every character in play is
  // unique and `allUnrestricted` no attachment in play is Restricted (503005:A:1).
  z.strictObject({ kind: z.literal("hobbit"), is: z.enum(["riddleDeck", "riddleCards", "boonsAtLeast", "lowProgress", "allUnique", "allUnrestricted", "typeMatched", "firstMerry", "mustBoth", "mayChoose", "progressAtLeast", "boonsBelow"]), min: z.number().int().min(0).optional() }),
  // The Mirror of Galadriel (families/alep-standalone/mirror/index.ts): `subjectUnmarked` the card the event is about holds no `fellBackUsed` mark, set by MarkSubject (Fall Back!, 505054:A:2: one copy for each explored location); `handAtLeastThree` the acting player holds 3 or more cards in hand (506085:A:1); `fewAttachments` the player who controls the most attachments controls 3 or fewer (506082:A:1); `oddRound` the round number is odd ("Ignore the Forced effect on Siege of Middle-earth during even-numbered rounds", 506068:A:2).
  z.strictObject({ kind: z.literal("mirror"), is: z.enum(["oddRound", "subjectUnmarked", "fewAttachments", "handAtLeastThree", "fiveBoons", "easy", "siegeForced", "byYou"]) }),
  z.strictObject({ kind: z.literal("regionHasToken") }),
  z.strictObject({ kind: z.literal("shadowEffectDealt") }),
  // The Captives in play (the Uruk-hai's heroes under To Isengard! or held by an enemy; src/rules/families/captives): at least `min` and at most `max` of them, or with `of: "actor"` only the acting seat's ("a seat with no Captive chooses one", 143069:A:1; "if there are no Captives in play", 143022:A:1).
  z.strictObject({ kind: z.literal("captives"), min: z.number().int().min(0).optional(), max: z.number().int().min(0).optional(), of: z.literal("actor").optional() }),
  // A Resolution's ChooseOption was answered with `option` (the first player's answer for the group, or any seat's when each player answers): "either each player earns one of the Skill boons ... or one player
  // earns Beyond All Hope" (143071:B:1). False until the option is chosen. Read by src/rules/families/campaign/resolution.ts.
  z.strictObject({ kind: z.literal("picked"), name: z.string().min(1), option: z.string().min(1) }),
  // Some living player's hand holds at least `min` and at most `max` cards: "If any player has 3 or fewer cards in his hand" (143081:B:1, `max: 3`), "3 or more" (`min: 3`).
  // With `every`: every living player's hand does ("each player holds at least 3 cards", the cost of 144070:B:2 paid by each hand; rr.cost).
  z.strictObject({ kind: z.literal("anyHand"), min: z.number().int().min(0).optional(), max: z.number().int().min(0).optional(), every: z.literal(true).optional() }),
  // Each hero the actor controls can be given 1 poison now: none is unconscious and the actor's deck holds a card for each ("give 1 poison to each hero he controls", 905807:A:1; rr.effects). Read by the poison family.
  z.strictObject({ kind: z.literal("canPoisonAllHeroes") }),
  // The actor played at least 1 ally from his hand in the Planning phase of this round ("each player who played at least 1 ally this phase", 905904:A:1; rr.play-and-put-into-play). Read by the nightmare family.
  z.strictObject({ kind: z.literal("playedAllyThisPhase") }),
  // The Fell Summer cards (308001 to 308011; families/fellsummer/). `fellAttributeRoom`: the source holds fewer attribute tokens of `stat` than its cap ("cannot have more than 2 of the same attribute token", 308005:A:1). `fellMainQuestLeft`: the main quest card has at least `min` quest points left ("cannot trigger if the main quest has only 1 quest point remaining", 308004:A:1).
  // `fellUnderLimit`: fewer copies of the source's title are in play than characters with the trait of its `LimitPerTrait` are in play (308010:A:1).
  // `fellActiveThreat`: an active location is in play and its Threat is at least `min` ("while the active location has at least 4 Threat", 310076:A:1).
  // `fellGiftedAttach`: the answered "attached" event's attachment went on a host that is ineligible only by Traits or resource icons (505062:B:2; the source's `AttachBeyondTraits`). `fellOtherControlsSubject`: the answered event's card is controlled by another player than the source's controller ("if another player now controls that attachment").
  // A condition of one Fell Summer scenario, or of the cycle's shared sets (families/fellsummer/names.ts): the `condition` hook that owns `is` reads the other keys.
  z.strictObject({ kind: z.literal("fell"), is: z.enum(FELL_CONDITIONS), min: z.number().int().min(0).optional(), max: z.number().int().min(0).optional(), code: z.string().min(1).optional(), name: z.string().min(1).optional(), trait: z.string().min(1).optional(), card: z.enum(["self", "picked", "subject", "attacker"]).optional() }),
  z.strictObject({ kind: z.literal("fellAttributeRoom"), stat: z.enum(["willpower", "attack", "defense"]) }),
  z.strictObject({ kind: z.literal("fellMainQuestLeft"), min: z.number().int().positive() }),
  z.strictObject({ kind: z.literal("fellUnderLimit") }),
  z.strictObject({ kind: z.literal("fellActiveThreat"), min: z.number().int().positive() }),
  z.strictObject({ kind: z.literal("fellGiftedAttach") }),
  z.strictObject({ kind: z.literal("fellOtherControlsSubject") }),
]);
