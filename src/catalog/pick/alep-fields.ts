// The pick filters the player cards of A Long-extended Party add (docs/scenarios/alep-player-cards.md): the Shire, Fellsummer, Strange News in Bree and The Last Alliance fields, and The Mirror of Galadriel's, that no official card reads. They are read by the families' pick hooks
// (src/rules/families/shire/pick.ts, fellsummer/pick.ts, alliance/index.ts, sidequests/starting.ts, alep-standalone/mirror/pick.ts) and by src/rules/interpret/pick.ts; effect-schema-pick.ts spreads them into the Pick filter.
import { z } from "zod";

export const alepPickFields = {
  // An attachment the source hero may take by paying its printed cost from the resource pools of its player's heroes, whatever their sphere (307004:A:2): the heroes hold enough, the card may stay on the source hero (Limit 1 per hero, a bar on its attachments)
  // though it is "ineligible". Read by the shire family (families/shire/pick.ts).
  payableAttach: z.literal(true).optional(),
  // The hero The Riddle-game chose (`thief`) or the attachment it attached (`present`), by the flag its Setup put on it (307022:A:1); `costOfOther`: a card whose printed cost (none counts 0) is the Threat (none counts 0) of the card the answered event dealt (307023:A:2). Read by the shire family (src/rules/families/shire/pick.ts, shirePickMatches).
  riddleRole: z.enum(["thief", "present"]).optional(),
  costOfOther: z.literal(true).optional(),
  // The first or second trait of the asking seat's The Last Alliance pair (300085:B:1; families/alliance/).
  allianceTrait: z.enum(["first", "second"]).optional(),
  // A hero whose threat cost is higher than that of the hero the source card is attached to ("attach it to a hero with a higher threat cost than the attached hero", 307018:A:3). Read by src/rules/families/shire/pick.ts (shirePickMatches).
  higherThanHost: z.literal(true).optional(),
  // A card whose printed Traits hold this one: a Trait another card grants does not count ("a hero with the printed Minstrel trait", 307016:A:1; rr.printed). Read by src/rules/families/shire/pick.ts (shirePickMatches).
  printedTrait: z.string().min(1).optional(),
  // A hero chosen at the start of the game, a card of the deck-building choice ("your starting heroes", 501053:A:1). `startingPartner`: a starting hero whose seat has another starting hero with this printed sphere ("a resource icon matching the other hero's printed sphere"). Read by src/rules/families/sidequests/starting.ts.
  startingHero: z.literal(true).optional(),
  startingPartner: z.enum(["leadership", "tactics", "spirit", "lore"]).optional(),
  // An attachment whose host has this trait and is in this state ("a Staff attachment on an Istari character", 308011:B:1); `highestPrintedX`: an enemy whose highest printed attribute (Threat, Attack, Defense or hit points) is the X the event was played for ("X is that enemy's highest printed attribute", 308010:A:2). Read by src/rules/families/fellsummer/pick.ts.
  hostWith: z.strictObject({ trait: z.string().min(1).optional(), state: z.enum(["ready", "exhausted"]).optional() }).optional(),
  highestPrintedX: z.literal(true).optional(),
  // Fangs in the Dark (src/rules/families/fellsummer/pick.ts): `doomedWord`, the printed text box holds the word "doomed" and is not blank (309037:A:1); `betweenWalls`, an ally an arrangement of Ring Wall A put between the Walls (309047:A:2); `fearAttached`, an enemy that holds the flag of an Oathbreaker ally attached to it as a Fear attachment (a stat condition reads no CountsAs trait, 309041:A:2); `notOnCharacter`, an attachment on no character: unattached or on an enemy, a location or a quest ("if it is not attached to a character", 310075:A:1).
  doomedWord: z.literal(true).optional(),
  notOnCharacter: z.literal(true).optional(),
  betweenWalls: z.literal(true).optional(),
  fearAttached: z.literal(true).optional(),
  // A card that prints flavor text (`hasFlavor` of its catalog row; "If that card has flavor text", 307009:A:1). Read by src/rules/interpret/pick.ts.
  hasFlavor: z.literal(true).optional(),
  // The cards at any stage of The Siege of Erebor, not only the chooser's: every staging area and every engaged enemy ("an enemy at any stage", 502004:B:3). Read by the alep-standalone family (siege/hooks.ts, the pool hook).
  atAnyStage: z.literal(true).optional(),
  // The cards at the stage of the card whose effect it is, whoever acts: its staging area, its active location and the enemies engaged with its players ("a location at this stage" of Iron Hills Reinforcements, 502008:A:2, which any player at any stage may trigger). Read like `atAnyStage`.
  atSourceStage: z.literal(true).optional(),
  // The Hobbit (families/alep-standalone/hobbit/hooks.ts): `riddled` a card exhausted for Riddles in the Dark that is still exhausted (503003:A:2), `poisoned` a character with at least 1 poison token, `mostPoisoned` a card with the most poison tokens among the cards the pick leaves, `topWillpower` a hero the seat controls with the highest Willpower of them (503023:A:1).
  hobbit: z.enum(["riddled", "poisoned", "mostPoisoned", "inBoons", "needsBarrels", "topWillpower"]).optional(),
  // The Mirror of Galadriel (src/rules/families/alep-standalone/mirror/pick.ts): `discardedHere`, only a card the running DiscardEncounterTop discarded (506074:A:2); `turnedAlly`, an enemy that is a printed ally with turncoat (506087:B:3); `printedMaxWillpower`, a character whose printed Willpower is at most this ("0 or 1 printed Willpower");
  // `zeroAttackOrDefense`, a card whose printed Attack or printed Defense is 0 ("an ally with 0 Attack or 0 Defense", 505047:A:1); `deserter`, a character that lost its Traits to Sauron (the flag `blanksTraits`). the Mirror's "each character with the printed Gondor trait" uses `printedTrait` (above), read by the shire family's hook for every scenario.
  discardedHere: z.literal(true).optional(),
  turnedAlly: z.literal(true).optional(),
  printedMaxWillpower: z.number().int().min(0).optional(),
  zeroAttackOrDefense: z.literal(true).optional(),
  deserter: z.literal(true).optional(),
} as const;
