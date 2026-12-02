import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// The Drúadan Forest Nightmare (deck 9023, data/printed/nightmare.json). The setup card stops the resource phase's collection, tops each hero's pool up to 5 and puts Garden of Poisons into the staging area, and tops the pools up to 3 once stage 2B is revealed. Drû-buri-Drû (902302) takes the
// place of the set-aside 06045 (the records of the base scenario read the card the game dealt, families/nightmare/guards.ts twinCode). Prowl X is written as the base cards write it (families/pelargir/group-discard.ts); the Warrior's bar on heroes with no resources, the Stalker's engagement cost, Prowl read as
// an amount, TriggerProwl and the trigger `resourcesDiscarded` are the pelargir family's (families/pelargir/nightmare/engage-bars.ts, prowl.ts). The readings are in docs/scenarios/against-the-shadow/the-druadan-forest.md (Nightmare).
// Rules: ats.prowl, ats.prowl-example, ats.setup-the-druadan-forest, rr.resources, rr.cost, rr.optional-engagement, rr.travel, rr.victory, rr.cannot, rr.setup, rr.reveal (data/rules/entries.json).
const DRU_BURI_DRU = "902302";
const WOSE: PickSpec = { type: "enemy", control: "any", trait: "Wose", staging: true };
const ANY_HERO: PickSpec = { type: "hero", control: "any" };
const NO_RESOURCES: PickSpec = { ...ANY_HERO, hasResources: false };
const STONEWAIN: PickSpec = { type: "location", control: "any", staging: true, names: ["Stonewain Valley"], who: "firstPlayer" };
const EARLIER_STONEWAIN: PickSpec = { ...STONEWAIN, earlierCopy: true };
const FIRST_COPY: Condition = { kind: "not", condition: { kind: "canPick", pick: EARLIER_STONEWAIN } };
const STAGE_2: Condition = { kind: "matches", card: "subject", pick: { type: "card", control: "any", names: ["An Untimely End"] } };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 902301 The Drúadan Forest Nightmare (setup card). A:2: no hero collects resources in the resource phase. A:3 (Setup): each hero is topped up to 5 resources, Garden of Poisons is found in the encounter deck and added to the staging area, and the deck is shuffled.
  // A:4: after stage 2B is revealed each hero with fewer than 3 resources is topped up to 3.
  { id: "902301:constant:1", cardCode: "902301", lines: ["902301:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noCollect", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  // Gaining includes adding (faq.moving-resources-is-not-adding): in the resource phase no card effect gives a hero resources either.
  { id: "902301:constant:2", cardCode: "902301", lines: ["902301:A:2"], timing: "constant", condition: { kind: "phase", is: "Resource" }, instructions: [{ verb: "ModifyStat", stat: "noCardResources", amount: 1, until: "whileSourceInPlay", holders: ANY_HERO }] },
  {
    id: "902301:setup:1",
    cardCode: "902301",
    lines: ["902301:A:3"],
    timing: "setup",
    instructions: [{ verb: "TopUpResources", amount: 5 }, { verb: "SearchToStaging", code: "06051", deckOnly: true }, { verb: "ShuffleEncounterDeck" }],
  },
  {
    id: "902301:forced:1",
    cardCode: "902301",
    lines: ["902301:A:4"],
    timing: "forced",
    trigger: "afterStageRevealed",
    condition: STAGE_2,
    instructions: [{ verb: "TopUpResources", amount: 3 }],
  },

  // 902302 Drû-buri-Drû (replaces 06045). A:1: at most 1 damage each round. A:2: each other Wose enemy in play gets +1 Attack and +1 Defense. A:3: the players cannot win unless he is in the victory display.
  { id: "902302:constant:1", cardCode: DRU_BURI_DRU, lines: ["902302:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "damageCap", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "902302:constant:2",
    cardCode: DRU_BURI_DRU,
    lines: ["902302:A:2"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: { ...WOSE, other: true } }, { verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", holders: { ...WOSE, other: true } }],
  },
  { id: "902302:constant:3", cardCode: DRU_BURI_DRU, lines: ["902302:A:3"], timing: "constant", condition: { kind: "inVictory", code: DRU_BURI_DRU, is: false }, instructions: [{ verb: "Restrict", what: "advance" }] },

  // 902303 Drúadan Warrior. A:1: Prowl 2 when revealed from the encounter deck (a Forced record of its own, as the base cards have). A:2: a hero with no resources cannot be declared as an attacker or defender against it.
  { id: "902303:forced:1", cardCode: "902303", lines: ["902303:A:1"], timing: "forced", trigger: "revealed", subject: "self", byEncounterDeck: true, instructions: [{ verb: "GroupDiscardResources", amount: 2 }] },
  { id: "902303:constant:1", cardCode: "902303", lines: ["902303:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "barsResourcelessHeroes", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 902304 Drúadan Stalker (Archery 3 is its keyword). A:2: to engage it optionally a player spends 2 resources. A:3 (Shadow): the attacker gets +X Attack, X its Prowl value.
  // The flag bars the engagement while the player's heroes hold fewer than 2 resources (the pelargir family's optional-engagement hook); the Forced record takes the payment, the player choosing the heroes, as a spend that Stonewain Valley and the other spend triggers hear.
  { id: "902304:constant:1", cardCode: "902304", lines: ["902304:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "optionalEngageResources", amount: 2, until: "whileSourceInPlay", target: "self" }] },
  { id: "902304:forced:1", cardCode: "902304", lines: ["902304:A:2"], timing: "forced", trigger: "optionallyEngaged", subject: "self", instructions: [{ verb: "SpendResources", amount: 2 }] },
  { id: "902304:shadow:1", cardCode: "902304", lines: ["902304:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { prowl: "attacker" }, until: "endOfAttack", target: "attacker" }] },

  // 902305 Devil's Mirk (Immune to player card effects is its keyword). A:2: no character is healed while it is in the staging area. A:3: each Wose enemy gets +2 Defense while it is the active location.
  { id: "902305:constant:1", cardCode: "902305", lines: ["902305:A:2"], timing: "constant", condition: { kind: "sourceIn", zone: "staging" }, instructions: [{ verb: "ModifyStat", stat: "cannotBeHealed", amount: 1, until: "whileSourceInPlay", holders: { type: "character", control: "any" } }] },
  { id: "902305:constant:2", cardCode: "902305", lines: ["902305:A:3"], timing: "constant", condition: { kind: "sourceIn", zone: "activeLocation" }, instructions: [{ verb: "ModifyStat", stat: "defense", amount: 2, until: "whileSourceInPlay", holders: WOSE }] },

  // 902306 Eilenach. A:1: the players cannot travel to it while a hero has no resources. A:2 (Shadow): the defending character takes 1 damage if it has no resources (an ally has none).
  { id: "902306:constant:1", cardCode: "902306", lines: ["902306:A:1"], timing: "constant", condition: { kind: "canPick", pick: NO_RESOURCES }, instructions: [{ verb: "Restrict", what: "travel" }] },
  {
    id: "902306:shadow:1",
    cardCode: "902306",
    lines: ["902306:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Pick", pick: { type: "character", control: "any", defending: true, hasResources: false } }, { verb: "DamageCard", amount: 1, target: "picked" }],
  },

  // 902307 Stonewain Valley. A:1: in the staging area, the resources the first player spends or discards are placed on it. A:2: +1 Threat for each resource on it.
  ...(["resourcesSpent", "resourcesDiscarded"] as const).map(
    (trigger, index): Effect => ({
      id: `902307:forced:${index + 1}`,
      cardCode: "902307",
      lines: ["902307:A:1"],
      timing: "forced",
      trigger,
      eventSeat: "you",
      // Two copies: the first copy in the staging area answers for both, and the first player chooses a copy for each resource (the other copy sees an earlier one and does nothing).
      condition: { kind: "sourceIn", zone: "staging" },
      instructions: [{ verb: "Repeat", times: { x: true }, instructions: [{ verb: "Pick", pick: STONEWAIN, when: FIRST_COPY }, { verb: "PlaceResourceTokens", amount: 1, on: "picked", when: FIRST_COPY }] }],
    }),
  ),
  { id: "902307:constant:1", cardCode: "902307", lines: ["902307:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { stat: "resources", of: "self" }, until: "whileSourceInPlay", target: "self" }] },

  // 902308 Drums of the Wild Men. A:1: each player triggers the Prowl of each enemy engaged with him, then returns each Wose engaged with him to the staging area; with no Wose engaged with any player it gains surge (read first, it counts the enemies the effect returns).
  {
    id: "902308:whenRevealed:1",
    cardCode: "902308",
    lines: ["902308:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "GainSurge", when: { kind: "not", condition: { kind: "canPick", pick: { type: "enemy", control: "any", trait: "Wose" } } } },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "TriggerProwl" }, { verb: "Each", pick: { type: "enemy", control: "you", trait: "Wose", engaged: "you" }, instructions: [{ verb: "ReturnToStaging", target: { kind: "picked" } }] }] },
    ],
  },

  // 902309 Poison-darts (Surge is its keyword). A:2: it attaches to the enemy in play with the highest engagement cost and counts as a Weapon attachment: the enemy gets +2 Attack and gains Archery 2.
  { id: "902309:whenRevealed:1", cardCode: "902309", lines: ["902309:A:2"], timing: "whenRevealed", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, highestEngagementCost: true, who: "firstPlayer" } }, { verb: "AttachSelfToPicked", unlimited: true }] },
  {
    id: "902309:constant:1",
    cardCode: "902309",
    lines: ["902309:A:2"],
    timing: "constant",
    condition: { kind: "sourceIn", zone: "attached" },
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", target: "host" }, { verb: "ModifyStat", stat: "archery", amount: 2, until: "whileSourceInPlay", target: "host" }],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
