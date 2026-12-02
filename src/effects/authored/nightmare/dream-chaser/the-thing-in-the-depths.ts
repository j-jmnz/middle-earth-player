import type { Effect, PickSpec } from "../../../../catalog/boundary.ts";

import { ALWAYS } from "../../conditions.ts";

// The Thing in the Depths Nightmare (deck 9050, data/printed/nightmare.json). The setup card makes the Thing attack each player as it enters play, gives stage 3 a Forced effect that reveals a location when the players have too few, and
// resolves the Grapple keyword of every Tentacle at the end of each refresh phase. The cards are Captain's Quarters and Aft Cabin (Deck locations that read the grappled enemies), Tumultuous Waters, Corsair Duelist, Slithering Arm, Crashing Arm
// and Deep Maelstrom. The readings are in docs/scenarios/dream-chaser.md (Nightmare: The Thing in the Depths).
// Rules: dcce.grapple, dcce.ship-objectives, dcce.ship-enemies, rr.replacement-effects, rr.step-6-4-3, rr.shadow-effects, rr.cannot, rr.effects, rr.priority-of-simultaneous-resolution, rr.running-out-of-cards, rr.in-play-and-out-of-play,
// faq.enemy-attacks-outside-combat (data/rules/entries.json).
const THING: PickSpec = { type: "enemy", control: "any", staging: true, names: ["The Thing in the Depths"] };
// Every Raider card in play: an enemy, or the objective ally side Captain Sahír and Na'asiyah show after stage 2.
const RAIDER_CARD: PickSpec = { type: "card", control: "any", engagedEnemies: true, trait: "Raider" };
const SAHIR_CARD: PickSpec = { type: "card", control: "any", engagedEnemies: true, names: ["Captain Sahír"] };
const OTHER_RAIDER_CARD: PickSpec = { ...RAIDER_CARD, exceptNames: ["Captain Sahír"] };
const LOCATION_COUNT: PickSpec = { type: "location", control: "any", staging: true };
const UNDEFENDED = { kind: "undefended" } as const;
const SAHIR_ENEMY_CODE = "11076";

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 905001 The Thing in the Depths Nightmare (setup card). A:2: after the Thing enters play it attacks each player in turn order from the staging area, dealt a shadow card for each attack (as Lashing Tentacles, 12056:A:1). A:3: stage 3B gains a Forced effect: at the
  // beginning of each quest phase, with fewer locations in play (staging area and active) than players, cards are discarded from the top of the encounter deck until a location is discarded, and that location is revealed. A:4: at the end of the refresh phase the
  // Grapple keyword resolves on each Tentacle enemy in play (engaged, in the staging area or grappled), in the order the first player chooses.
  {
    id: "905001:forced:1",
    cardCode: "905001",
    lines: ["905001:A:2"],
    timing: "forced",
    trigger: "encounterEnteredPlay",
    subject: THING,
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Pick", pick: THING }, { verb: "AttackFromStaging" }] }],
  },
  {
    id: "905001:forced:2",
    cardCode: "905001",
    lines: ["905001:A:3"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, { kind: "onStage", stage: 3 }, { kind: "less", left: { count: LOCATION_COUNT }, right: { players: true } }] },
    instructions: [{ verb: "DiscardUntil", type: "location", reshuffle: true }, { verb: "ResolveWhenRevealed", card: "picked", reveal: true }],
  },
  { id: "905001:forced:3", cardCode: "905001", lines: ["905001:A:4"], timing: "forced", trigger: "endOfPhase", condition: { kind: "all", conditions: [{ kind: "phase", is: "Refresh" }, { kind: "onStage", stage: 3 }] }, instructions: [{ verb: "ResolveGrappleEach", trait: "Tentacle" }] },

  // 905002 Captain's Quarters. A:1: while an enemy is grappled with it, every Raider card in play is considered to have no resources (the tokens stay; every count and cost reads 0). A:2 (Travel): 2 resources on Captain Sahír, in play or in any out-of-play zone (set aside, the encounter deck or discard pile, the victory display), and 1 on each other
  // Raider card in play.
  { id: "905002:constant:1", cardCode: "905002", lines: ["905002:A:1"], timing: "constant", condition: { kind: "grappledSelf" }, instructions: [{ verb: "ModifyStat", stat: "noResourcesRead", amount: 1, until: "whileSourceInPlay", holders: RAIDER_CARD }] },
  {
    id: "905002:travel:1",
    cardCode: "905002",
    lines: ["905002:A:2"],
    timing: "travel",
    instructions: [
      { verb: "AddResourcesSetAside", codes: [SAHIR_ENEMY_CODE], amount: 2, anyOutOfPlay: true },
      { verb: "Each", pick: SAHIR_CARD, instructions: [{ verb: "PlaceResourceTokens", amount: 2, on: "picked" }] },
      { verb: "Each", pick: OTHER_RAIDER_CARD, instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "picked" }] },
    ],
  },

  // 905003 Aft Cabin. A:1: while it is in the staging area, each enemy grappled with a Deck location adds 3 Threat to it instead of 2 (a replacement: two copies still give 3). A:2: after an enemy is detached from it, that enemy gets +3 Defense until the end of the round.
  { id: "905003:constant:1", cardCode: "905003", lines: ["905003:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "staging" }, instructions: [{ verb: "ModifyStat", stat: "grappleThreatThree", amount: 1, until: "whileSourceInPlay", holders: { type: "location", control: "any", trait: "Deck" } }] },
  {
    id: "905003:forced:1",
    cardCode: "905003",
    lines: ["905003:A:2"],
    timing: "forced",
    trigger: "grappleDetached",
    // The event is about the detached enemy (back in the staging area or engaged); the condition reads the location it left.
    subject: { type: "enemy", control: "any", staging: true },
    condition: { kind: "matches", card: "other", pick: { type: "location", control: "any", isSource: true } },
    instructions: [{ verb: "ModifyStat", stat: "defense", amount: 3, until: "endOfRound", target: "subject" }],
  },

  // 905004 Tumultuous Waters. A:1 (When Revealed): each character with 1 or less Willpower is exhausted, any controller's; then every hero and objective ally that is still ready loses all its resources. A:2 (Shadow): a defending character with 1 or less
  // Willpower leaves the attack undefended.
  {
    id: "905004:whenRevealed:1",
    cardCode: "905004",
    lines: ["905004:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Each", pick: { type: "character", control: "any", maxWillpower: 1 }, instructions: [{ verb: "Exhaust", target: { kind: "picked" } }] },
      { verb: "Each", pick: { type: "hero", control: "any", state: "ready", hasResources: true }, instructions: [{ verb: "DiscardResources", amount: { stat: "resources", of: "picked" }, target: "picked" }] },
      { verb: "Each", pick: { type: "ally", control: "any", objective: true, state: "ready", hasResources: true }, instructions: [{ verb: "DiscardResources", amount: { stat: "resources", of: "picked" }, target: "picked" }] },
    ],
  },
  { id: "905004:shadow:1", cardCode: "905004", lines: ["905004:A:2"], timing: "shadow", instructions: [{ verb: "ConsiderUndefended", when: { kind: "matches", card: "defender", pick: { type: "character", control: "any", maxWillpower: 1 } } }] },

  // 905005 Corsair Duelist (a Raider). A:1: it enters play with 2 resources. A:2: while it has a resource, being defeated costs it 1 resource and all its damage instead. A:3 (Shadow): the attacking enemy gets +1 Attack for each resource on it.
  { id: "905005:triggered:1", cardCode: "905005", lines: ["905005:A:1"], timing: "triggered", trigger: "encounterEnteredPlay", subject: "self", instructions: [{ verb: "PlaceResourceTokens", amount: 2, on: "self" }] },
  { id: "905005:constant:1", cardCode: "905005", lines: ["905005:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "resourceInsteadOfDestroyed", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "905005:shadow:1", cardCode: "905005", lines: ["905005:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { stat: "resources", of: "attacker" }, until: "endOfAttack", target: "attacker" }] },

  // 905006 Slithering Arm (Surge and Grapple (most enemies grappled) are keyword lines). A:2: after it engages a player it makes an immediate attack against that player. A:3 (Shadow): the defending player either resolves its Grapple keyword or treats the attack as
  // undefended (the grapple option is always offered: with no location in the staging area Grapple adds the enemy to the staging area, dcce.grapple).
  { id: "905006:forced:1", cardCode: "905006", lines: ["905006:A:2"], timing: "forced", trigger: "engaged", subject: "self", eventSeat: "you", instructions: [{ verb: "AttackActor" }] },
  {
    id: "905006:shadow:1",
    cardCode: "905006",
    lines: ["905006:A:3"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "grapple", instructions: [{ verb: "ResolveGrapple", target: "self" }] },
          { id: "undefended", requires: { kind: "not", condition: UNDEFENDED }, instructions: [{ verb: "ConsiderUndefended" }] },
        ],
      },
    ],
  },

  // 905007 Crashing Arm (Grapple (fewest enemies grappled) is a keyword line; its Shadow is read by a template). A:2: after it is detached from a location it is dealt 3 shadow cards.
  { id: "905007:forced:1", cardCode: "905007", lines: ["905007:A:2"], timing: "forced", trigger: "grappleDetached", subject: "self", instructions: [1, 2, 3].map(() => ({ verb: "DealShadowTo" as const, target: "self" as const, inPlay: true })) },

  // 905008 Deep Maelstrom. A:1 (When Revealed, cannot be canceled): with no location in play free of grappled enemies it gains Doomed 5 (read first: a revealed Arm can grapple a location); then one card is revealed for each location in play with no enemy grappled
  // with it. A:2 (Shadow): +1 Attack for each enemy grappled with a location.
  {
    id: "905008:whenRevealed:1",
    cardCode: "905008",
    lines: ["905008:A:1"],
    timing: "whenRevealed",
    uncancelable: ALWAYS,
    instructions: [{ verb: "Doomed", amount: 5, when: { kind: "less", left: { ungrappled: true }, right: 1 } }, { verb: "RevealEncounter", times: { ungrappled: true }, when: { kind: "less", left: 0, right: { ungrappled: true } } }],
  },
  { id: "905008:shadow:1", cardCode: "905008", lines: ["905008:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { grappled: true }, until: "endOfAttack", target: "attacker" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
