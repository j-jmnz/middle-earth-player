import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// The Weather Hills Nightmare (deck 9038, data/printed/nightmare.json). The setup card's recipe is inert (the build applies it). Its Setup moves each Captive Villager and Rearguard Ambusher from the encounter deck into the Orc deck the scenario dealt (the quest card's Setup shuffles it again); the Villager is an objective
// that the top Orc deck card guards (rr.guarded) until it leaves play. The Orc deck, the Mission objective and the Weather cards are the scenario's vocabulary (../angmar-awakened/the-weather-hills.ts). The readings are in docs/scenarios/angmar-awakened/the-weather-hills.md (Nightmare).
// Rules: mec108.orc-deck, rr.setup, rr.guarded, rr.reveal, rr.cancel, rr.effects, rr.first-player, rr.defending-player, rr.engagement-check, rr.optional-engagement, rr.in-play-and-out-of-play, rr.step-6-4-2, faq.enemy-attacks-outside-combat, faq.cancel-encounter-card, faq.cancel-encounter-effect (data/rules/entries.json).
const HUNTING_THE_ORCS = "09071";
const SAVAGE_COUNTER_ATTACK = "09072";
const CAPTIVE_VILLAGER = "903812";
const REARGUARD_AMBUSHER = "903813";

const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ACTIVE: Condition = { kind: "sourceIn", zone: "activeLocation" };
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const CAN_PICK_MINE: Condition = { kind: "canPick", pick: MY_CHARACTER };
const ORC_ENEMY: PickSpec = { type: "enemy", control: "any", trait: "Orc" };
// "the Mission objective": Hunting the Orcs, or Savage Counter-attack once it is flipped.
const MISSION: PickSpec = { type: "objective", control: "any", trait: "Mission" };
const MISSION_HOLDS_TOKEN: Condition = { kind: "any", conditions: [{ kind: "tokens", code: HUNTING_THE_ORCS, min: 1 }, { kind: "tokens", code: SAVAGE_COUNTER_ATTACK, min: 1 }] };
const REMOVE_MISSION_TOKEN = [{ verb: "Pick", pick: MISSION }, { verb: "RemoveResourceTokens", on: "picked", amount: 1 }] as const;
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
// A Captive Villager that an encounter card guards (rr.guarded).
const GUARDED_VILLAGER: Condition = { kind: "canPick", pick: { type: "objective", control: "any", names: ["Captive Villager"], hasGuard: true } };
// "Each player must deal 1 damage to a character he controls."
const EACH_PLAYER_DAMAGES_ONE: Instruction = EACH_PLAYER([{ verb: "Pick", pick: MY_CHARACTER, when: CAN_PICK_MINE }, { verb: "DamageCard", amount: 1, target: "picked", when: CAN_PICK_MINE }]);

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 903811 The Weather Hills Nightmare (setup card). A:2 (Setup): each Captive Villager and Rearguard Ambusher is shuffled into the Orc deck. A:3: while a Captive Villager is guarded by an encounter card the players cannot win: the last stage (2B, 09070:B:3) cannot be defeated (stage 1B is not barred, a guarded Villager can already be in play) (progress keeps being placed and the stage is defeated at once when the last guard
  // leaves, as Amon Forn's bar); a Captive Villager that leaves play loses the game.
  { id: "903811:setup:1", cardCode: "903811", lines: ["903811:A:2"], timing: "setup", instructions: [{ verb: "ShuffleEachIntoPile", pile: "angmarOrcs", codes: [CAPTIVE_VILLAGER, REARGUARD_AMBUSHER] }] },
  { id: "903811:constant:1", cardCode: "903811", lines: ["903811:A:3"], timing: "constant", condition: { kind: "all", conditions: [GUARDED_VILLAGER, { kind: "onStage", stage: 2 }] }, instructions: [{ verb: "Restrict", what: "advance" }] },
  { id: "903811:triggered:1", cardCode: "903811", lines: ["903811:A:3"], timing: "triggered", trigger: "leftPlay", subject: { type: "objective", control: "any", names: ["Captive Villager"] }, instructions: [{ verb: "LoseGame", reason: "A Captive Villager left play" }] },

  // 903812 Captive Villager (objective). A:1: after it enters play the top card of the Orc deck is revealed (its keywords and When Revealed resolve) and attached to it as its guard; both stay in the staging area, and an empty Orc deck gives no guard. A:2: while it is free of encounters the first player controls it (the control follows the first player token) and
  // counts 5 more Threat in his engagement checks only.
  {
    id: "903812:forced:1",
    cardCode: "903812",
    lines: ["903812:A:1"],
    timing: "forced",
    trigger: "encounterEnteredPlay",
    subject: "self",
    instructions: [{ verb: "AddFromPile", pile: "angmarOrcs", to: "staging", reveal: true, who: "firstPlayer" }, { verb: "AttachGuard", guard: "picked", to: "self" }],
  },
  { id: "903812:constant:1", cardCode: "903812", lines: ["903812:A:2"], timing: "constant", instructions: [{ verb: "GainControlWhenFree", who: "firstPlayer" }] },
  { id: "903812:constant:2", cardCode: "903812", lines: ["903812:A:2"], timing: "constant", condition: { kind: "freeOfEncounters" }, instructions: [{ verb: "ModifyStat", stat: "engagementThreat", amount: 5, until: "whileSourceInPlay", target: "actorSeat" }] },

  // 903813 Rearguard Ambusher. A:1: it cannot be optionally engaged (an engagement check or an effect still engages it). A:2: after it engages you, each damaged character you control, hero or ally, is exhausted.
  { id: "903813:constant:1", cardCode: "903813", lines: ["903813:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay" }] },
  { id: "903813:forced:1", cardCode: "903813", lines: ["903813:A:2"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "ExhaustEach", pick: { type: "character", control: "you", damaged: true } }] },

  // 903814 Angmar Raider. A:1: after a character the engaged player controls is healed (some damage removed), the Raider, engaged with that player, makes an immediate attack against him: one attack for each character healed. A:2 (Shadow): the attacking enemy gets +2 Defense until the end of the phase.
  { id: "903814:forced:1", cardCode: "903814", lines: ["903814:A:1"], timing: "forced", trigger: "healed", subject: { type: "character", control: "any" }, condition: { kind: "engagedWithActor" }, instructions: [{ verb: "ImmediateAttack", ownShadow: true }] },
  { id: "903814:shadow:1", cardCode: "903814", lines: ["903814:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 2, until: "endOfPhase", target: "attacker" }] },

  // 903815 Weather-torn Valley. A:1: no progress can be placed on it in the staging area. A:2: while it is the active location Weather cards cannot be canceled: the card, its When Revealed effects and its Shadow effect.
  { id: "903815:constant:1", cardCode: "903815", lines: ["903815:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "noProgressPlaced", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "903815:constant:2", cardCode: "903815", lines: ["903815:A:2"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "Uncancelable", trait: "Weather", card: true, whenRevealed: true, shadow: true }] },

  // 903816 Ruined Watch-tower. A:1: in the staging area, each time an Orc enemy is revealed each player deals 1 damage to a character he controls. A:2: while it is the active location each enemy in play gets +3 Defense.
  { id: "903816:forced:1", cardCode: "903816", lines: ["903816:A:1"], timing: "forced", trigger: "revealed", subject: ORC_ENEMY, condition: IN_STAGING, instructions: [EACH_PLAYER_DAMAGES_ONE] },
  { id: "903816:constant:1", cardCode: "903816", lines: ["903816:A:2"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "defense", amount: 3, until: "whileSourceInPlay", target: "enemies" }] },

  // 903817 Rain-washed Tracks (Weather). A:1: the first player decides for the table: remove 1 resource token from the Mission objective (offered while it holds one), or add 8 to the total Threat in the staging area this phase. A:2 (Shadow): the defending player either removes 1 token from the Mission objective or the attacking enemy gets +3 Attack.
  {
    id: "903817:whenRevealed:1",
    cardCode: "903817",
    lines: ["903817:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "token", requires: MISSION_HOLDS_TOKEN, instructions: [...REMOVE_MISSION_TOKEN] }, { id: "threat", instructions: [{ verb: "RaiseStagingThreat", amount: 8, until: "endOfPhase" }] }] }],
  },
  {
    id: "903817:shadow:1",
    cardCode: "903817",
    lines: ["903817:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "token", requires: MISSION_HOLDS_TOKEN, instructions: [...REMOVE_MISSION_TOKEN] }, { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker" }] }] }],
  },

  // 903818 Track the Orcs (side quest). A:1: while it is in play each enemy gets +10 engagement cost and cannot be optionally engaged. A:2: When Revealed: the top card of the Orc deck is revealed for the first player (the top 2 with 3 or more players); an empty or merged Orc deck is ignored.
  {
    id: "903818:constant:1",
    cardCode: "903818",
    lines: ["903818:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "engagementCost", amount: 10, until: "whileSourceInPlay", target: "enemies" },
      { verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay", target: "enemies" },
    ],
  },
  {
    id: "903818:whenRevealed:1",
    cardCode: "903818",
    lines: ["903818:A:2"],
    timing: "whenRevealed",
    instructions: [
      { verb: "AddFromPile", pile: "angmarOrcs", to: "staging", reveal: true, who: "firstPlayer" },
      { verb: "AddFromPile", pile: "angmarOrcs", to: "staging", reveal: true, who: "firstPlayer", when: { kind: "less", left: 2, right: { players: true } } },
    ],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
