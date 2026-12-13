import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The encounter deck of The Scouring of the Shire (500023 to 500036) and Frodo Baggins (500006). Readings are in docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md (Readings).
const IN_STAGING = { kind: "sourceIn", zone: "staging" } as const satisfies Condition;
const MY_ALLY: PickSpec = { type: "ally", control: "you" };
const MY_HERO_WITH_RESOURCE: PickSpec = { type: "hero", control: "you", hasResources: true };
const MY_READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
const HIGH_ATTACK_READY: PickSpec = { type: "character", control: "any", state: "ready", printedAttack: 3 };
// "In the staging area": the active location does not count.
const LOCATION_IN_STAGING: PickSpec = { type: "location", control: "any", staging: true, stagingOnly: true };
const RUFFIAN_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Ruffian" };
const ATTACKER_RUFFIAN = { kind: "matches", card: "attacker", pick: RUFFIAN_ENEMY } as const satisfies Condition;
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const WHILE = { until: "whileSourceInPlay" } as const;
const PLAYERS_EXACTLY = (n: number) => ({ kind: "count", pick: { type: "player", control: "any" }, min: n, max: n }) as const satisfies Condition;
// "If there are fewer than 1 Per Player <cards> in play": one copy of the steps for each number of players, which names the player count and the most cards that count allows.
const FEWER_PER_PLAYER = (pick: PickSpec, steps: readonly Instruction[]): Instruction[] => [1, 2, 3, 4].flatMap((n) => steps.map((step) => ({ ...step, when: { kind: "all", conditions: [PLAYERS_EXACTLY(n), { kind: "count", pick, max: n - 1 }] } }) as Instruction));
const ABOVE: Condition = { kind: "threatAboveEngagement", of: "attacker" };
const NOT_ABOVE: Condition = { kind: "not", condition: ABOVE };
// Shadow of Sharkey's Men (500034, 500035, 500036 share the first): if the player's threat is above the attacker's engagement cost it gets +2 Attack, otherwise the player's threat rises by 2.
const ABOVE_ATTACK_ELSE_THREAT: Instruction[] = [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker", when: ABOVE }, { verb: "RaiseThreat", amount: 2, who: "actor", when: NOT_ABOVE }];
const DAMAGE_OR_THREAT = (n: number): Instruction => ({ verb: "Choose", who: "actor", options: [{ id: "damage", instructions: [{ verb: "DamageCard", amount: n, target: "defender" }] }, { id: "threat", instructions: [{ verb: "RaiseThreat", amount: n, who: "actor" }] }] });

export const ENCOUNTER_RECORDS: readonly Effect[] = [
  // 500006 Frodo Baggins. A:1 the first player controls him (the token passes his control on). A:2 Response: after he is declared a defender, spend 1 Fellowship resource: the player's threat falls by the attacker's Threat and the attacker cannot take damage this round.
  { id: "500006:constant:1", cardCode: "500006", lines: ["500006:A:1"], timing: "constant", instructions: [{ verb: "ControlledBy", who: "firstPlayer", card: "self", follows: true }] },
  {
    id: "500006:response:1",
    cardCode: "500006",
    lines: ["500006:A:2"],
    timing: "response",
    trigger: "declaredDefender",
    subject: "self",
    cost: { kind: "resources", amount: 1, sphere: "fellowship" },
    instructions: [{ verb: "LowerThreat", amount: { stat: "threat", of: "other" }, who: "actor" }, { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfRound", target: "other" }],
  },

  // 500023 Feather-capped Shirriff. Indestructible; its damage to characters is a threat increase instead (Phantom's way, defended or not); +1 Attack while the engaged player's threat is above its engagement cost.
  { id: "500023:constant:1", cardCode: "500023", lines: ["500023:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "indestructible", amount: 1, ...WHILE, target: "self" }, { verb: "ModifyStat", stat: "phantom", amount: 1, ...WHILE, target: "self" }] },
  { id: "500023:constant:2", cardCode: "500023", lines: ["500023:A:2"], timing: "constant", condition: { kind: "threatAboveEngagement", of: "self" }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, ...WHILE, target: "self" }] },

  // 500024 Thieving Ruffian. When it attacks you: threat +1 for each attachment on the defending character (counted when the defender is declared).
  { id: "500024:forced:1", cardCode: "500024", lines: ["500024:A:1"], timing: "forced", trigger: "declaredDefender", subject: { type: "character", control: "any" }, condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", names: ["Thieving Ruffian"] } }, instructions: [{ verb: "RaiseThreat", amount: { stat: "attachments", of: "subject" }, who: "actor" }] },

  // 500025 Highway Robber. When it attacks you: discard 1 resource from a hero you control, or it gets +2 Attack for this attack (with no resource to discard the player takes the Attack).
  {
    id: "500025:forced:1",
    cardCode: "500025",
    lines: ["500025:A:1"],
    timing: "forced",
    trigger: "attacks",
    subject: "self",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "discard", requires: { kind: "canPick", pick: MY_HERO_WITH_RESOURCE }, instructions: [{ verb: "Pick", pick: MY_HERO_WITH_RESOURCE }, { verb: "DiscardResources", amount: 1, target: "picked" }] }, { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "self" }] }] }],
  },

  // 500026 Gang of Ruffians. A:1 Response when its attack would deal damage (after the shadow and the defender): the damage is distributed among the defending player's characters. A:2 after it attacks, if the attack destroyed one of your characters: discard 1 card at random from your hand and raise your threat by 1.
  { id: "500026:response:1", cardCode: "500026", lines: ["500026:A:1"], timing: "response", trigger: "wouldDealDamage", subject: "self", instructions: [{ verb: "ModifyStat", stat: "spreadsCombatDamage", amount: 1, until: "endOfAttack", target: "self" }] },
  { id: "500026:forced:1", cardCode: "500026", lines: ["500026:A:2"], timing: "forced", trigger: "attackResolved", subject: "self", condition: { kind: "attackDestroyed" }, instructions: [{ verb: "DiscardRandomFromHand" }, { verb: "RaiseThreat", amount: 1, who: "actor" }] },

  // 500027 The Lockholes. Peril. When revealed: the highest cost ally you control, with its attachments and tokens gone, is put facedown under The Lockholes; it comes back, ready, after The Lockholes is explored.
  { id: "500027:whenRevealed:1", cardCode: "500027", lines: ["500027:A:2"], timing: "whenRevealed", instructions: [{ verb: "ImprisonAlly" }] },
  { id: "500027:forced:1", cardCode: "500027", lines: ["500027:A:3"], timing: "forced", trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" }, instructions: [{ verb: "ReturnCapturedAlly" }] },

  // 500028 East Road. Peril. When revealed: raise your threat by 2 or East Road gains surge.
  { id: "500028:whenRevealed:1", cardCode: "500028", lines: ["500028:A:2"], timing: "whenRevealed", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 2, who: "actor" }] }, { id: "surge", instructions: [{ verb: "GainSurge" }] }] }] },

  // 500029 Shirriff House. After it becomes the active location, each character with 2 or more printed Attack exhausts. After it leaves play, the first player searches the deck and discard pile for a Shirriff enemy and engages it.
  { id: "500029:forced:1", cardCode: "500029", lines: ["500029:A:1"], timing: "forced", trigger: "becameActive", subject: "self", instructions: [{ verb: "ExhaustEach", pick: { type: "character", control: "any", printedAttack: 2 } }] },
  { id: "500029:forced:2", cardCode: "500029", lines: ["500029:A:2"], timing: "forced", trigger: "leftPlay", subject: "self", instructions: [{ verb: "SearchMove", trait: "Shirriff", type: "enemy", to: "engagedFirstPlayer" }, { verb: "ShuffleEncounterDeck" }] },

  // 500030 Hobbiton Road. After it leaves play, the first player chooses a player; a Ruffian from the discard pile is put into play engaged with that player. Shadow: 1 damage to the defending character or threat +1.
  {
    id: "500030:forced:1",
    cardCode: "500030",
    lines: ["500030:A:1"],
    timing: "forced",
    trigger: "leftPlay",
    subject: "self",
    instructions: [{ verb: "Pick", pick: { type: "player", control: "any", who: "firstPlayer" } }, { verb: "ActAs", who: "pickedPlayer" }, { verb: "Pick", pick: { type: "enemy", control: "any", from: "encounterDiscard", trait: "Ruffian" } }, { verb: "MoveEncounterCard", card: "picked", to: "engaged" }],
  },
  { id: "500030:shadow:1", cardCode: "500030", lines: ["500030:A:2"], timing: "shadow", instructions: [DAMAGE_OR_THREAT(1)] },

  // 500031 Brick Building. While in the staging area characters cannot be healed. Shadow: 2 damage or threat +2.
  { id: "500031:constant:1", cardCode: "500031", lines: ["500031:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "cannotBeHealed", amount: 1, ...WHILE, holders: { type: "character", control: "any" } }] },
  { id: "500031:shadow:1", cardCode: "500031", lines: ["500031:A:2"], timing: "shadow", instructions: [DAMAGE_OR_THREAT(2)] },

  // 500032 Wooden Shed. While in the staging area players cannot reduce their threat by more than 1 each round. Shadow: threat +1 or exhaust a character you control.
  { id: "500032:constant:1", cardCode: "500032", lines: ["500032:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "threatReductionCap", amount: 1, ...WHILE, target: "eachSeat" }] },
  {
    id: "500032:shadow:1",
    cardCode: "500032",
    lines: ["500032:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 1, who: "actor" }] }, { id: "exhaust", requires: { kind: "canPick", pick: MY_READY_CHARACTER }, instructions: [{ verb: "Pick", pick: MY_READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }] }] }],
  },

  // 500033 Surge. When revealed: each location gets +1 Threat until the end of the round; with fewer than 1 Per Player locations in the staging area a location is discarded from the deck and added to the staging area.
  {
    id: "500033:whenRevealed:1",
    cardCode: "500033",
    lines: ["500033:A:2"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ModifyStat", stat: "threat", amount: 1, until: "endOfRound", target: "locationsInPlay" },
      ...FEWER_PER_PLAYER(LOCATION_IN_STAGING, [{ verb: "DiscardUntil", type: "location" }, { verb: "MoveEncounterCard", card: "picked", to: "staging" }]),
    ],
  },

  // 500034 When revealed: each character with 3 or more printed Attack exhausts; a player none of whose characters it exhausts chooses and exhausts 1 character they control. Shadow: see ABOVE_ATTACK_ELSE_THREAT.
  {
    id: "500034:whenRevealed:1",
    cardCode: "500034",
    lines: ["500034:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([{ verb: "Pick", pick: MY_READY_CHARACTER, when: { kind: "not", condition: { kind: "canPick", pick: { ...HIGH_ATTACK_READY, control: "you" } } } }, { verb: "Exhaust", target: { kind: "picked" }, when: { kind: "not", condition: { kind: "canPick", pick: { ...HIGH_ATTACK_READY, control: "you" } } } }]),
      { verb: "ExhaustEach", pick: HIGH_ATTACK_READY },
    ],
  },
  { id: "500034:shadow:1", cardCode: "500034", lines: ["500034:A:2"], timing: "shadow", instructions: ABOVE_ATTACK_ELSE_THREAT },

  // 500035 When revealed: raise each player's threat by 4; then each player discards an ally they control and lowers their threat by its printed cost.
  {
    id: "500035:whenRevealed:1",
    cardCode: "500035",
    lines: ["500035:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "RaiseThreat", amount: 4, who: "eachSeat" }, EACH_PLAYER([{ verb: "Pick", pick: MY_ALLY, when: { kind: "canPick", pick: MY_ALLY } }, { verb: "LowerThreat", amount: { stat: "cost", of: "picked", printed: true }, who: "actor", when: { kind: "canPick", pick: MY_ALLY } }, { verb: "DiscardPicked", when: { kind: "canPick", pick: MY_ALLY } }])],
  },
  { id: "500035:shadow:1", cardCode: "500035", lines: ["500035:A:2"], timing: "shadow", instructions: ABOVE_ATTACK_ELSE_THREAT },

  // 500036 When revealed: each enemy in play gets +1 Attack until the end of the round; with fewer than 1 Per Player Ruffians in play a Ruffian is discarded from the deck and added to the staging area. Shadow: a Ruffian attacker attacks again; the defending player may discard an ally to cancel that.
  {
    id: "500036:whenRevealed:1",
    cardCode: "500036",
    lines: ["500036:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfRound", target: "enemies" },
      ...FEWER_PER_PLAYER(RUFFIAN_ENEMY, [{ verb: "DiscardUntil", type: "enemy", trait: "Ruffian" }, { verb: "MoveEncounterCard", card: "picked", to: "staging" }]),
    ],
  },
  {
    id: "500036:shadow:1",
    cardCode: "500036",
    lines: ["500036:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "cancel", requires: { kind: "all", conditions: [ATTACKER_RUFFIAN, { kind: "canPick", pick: MY_ALLY }] }, instructions: [{ verb: "Pick", pick: MY_ALLY }, { verb: "DiscardPicked" }] },
          { id: "allow", requires: ATTACKER_RUFFIAN, instructions: [{ verb: "ImmediateAttack", afterThis: true }] },
        ],
      },
    ],
  },
];
