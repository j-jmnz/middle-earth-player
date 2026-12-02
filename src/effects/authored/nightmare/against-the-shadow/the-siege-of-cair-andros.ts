import type { Effect, PickSpec } from "../../../../catalog/boundary.ts";

// The Siege of Cair Andros Nightmare (deck 9021, data/printed/nightmare.json). The setup card makes the player cards in the victory display worth nothing. The cards send damage and archery to the Battleground locations (Southron Mounted Archer, Orc Saboteur, Ruin and Wroth)
// and give three Battleground locations of their own that end with a price when they take enough damage (Besieged Courtyard, Walls of Cair Andros, Anduin Wharf). The readings are in docs/scenarios/against-the-shadow/the-siege-of-cair-andros.md (Nightmare).
// Rules: ats.cair-andros-location-damage, hon.archery, hon.battle, hon.siege, rr.damage, rr.defending-player, rr.shadow-effects, rr.victory, rr.step-6-4-2, rr.step-6-4-3, rr.cost, rr.discard-pile-and-victory-display (data/rules/entries.json).
const BATTLEGROUND: PickSpec = { type: "location", control: "any", trait: "Battleground" };
const OWN_CHARACTER: PickSpec = { type: "character", control: "you" };
const OWN_READY: PickSpec = { type: "character", control: "you", state: "ready" };
const ANY_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 902101 The Siege of Cair Andros Nightmare (setup card). A:2: during this game player cards in the victory display count no victory points (a flag on the table, read by the victory amount, the stage's bar and the score, as 901301:A:2 does).
  { id: "902101:setup:1", cardCode: "902101", lines: ["902101:A:2"], timing: "setup", instructions: [{ verb: "ModifyStat", stat: "playerVictoryIgnored", amount: 1, until: "endOfGame", target: "table" }] },

  // 902102 Southron Mounted Archer (Archery 5 is a keyword). A:2: while it is in play the players may assign the damage of the archery total to the Battleground locations in play as well as to characters.
  { id: "902102:constant:1", cardCode: "902102", lines: ["902102:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "archeryToBattleground", amount: 1, until: "whileSourceInPlay", target: "table" }] },

  // 902103 Orc Saboteur. A:1: when it attacks, the defending player names a Battleground location in play; all the damage of that attack goes on it instead of on the defender (none: the damage goes to the defender as usual). A:2 (Shadow): when this attack destroys a
  // character, the defending player deals 2 damage to a Battleground location in play.
  {
    id: "902103:forced:1",
    cardCode: "902103",
    lines: ["902103:A:1"],
    timing: "forced",
    trigger: "attacks",
    subject: "self",
    condition: { kind: "canPick", pick: BATTLEGROUND },
    instructions: [
      { verb: "Pick", pick: BATTLEGROUND },
      { verb: "ModifyStat", stat: "takesChosenDamage", amount: 1, until: "endOfAttack", target: "picked" },
      { verb: "ModifyStat", stat: "damageToChosen", amount: 1, until: "endOfAttack", target: "self" },
    ],
  },
  {
    id: "902103:shadow:1",
    cardCode: "902103",
    lines: ["902103:A:2"],
    timing: "shadow",
    instructions: [{ verb: "AfterAttack", instructions: [{ verb: "Pick", pick: { ...BATTLEGROUND, who: "firstPlayer" }, when: { kind: "x", min: 1 } }, { verb: "DamageCard", amount: 2, target: "picked", when: { kind: "x", min: 1 } }] }],
  },

  // 902104 Orc Ravager. A:1: each time it is dealt a shadow card (an additional card too) it gets +2 Defense until the end of the phase. A:2 (Shadow): the defending player exhausts a ready character he controls (none: nothing), and the attacking enemy is dealt another shadow card.
  { id: "902104:forced:1", cardCode: "902104", lines: ["902104:A:1"], timing: "forced", trigger: "shadowDealtTo", subject: "self", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 2, until: "endOfPhase", target: "self" }] },
  {
    id: "902104:shadow:1",
    cardCode: "902104",
    lines: ["902104:A:2"],
    timing: "shadow",
    instructions: [
      { verb: "Pick", pick: OWN_READY, when: { kind: "canPick", pick: OWN_READY } },
      { verb: "Exhaust", target: { kind: "picked" }, when: { kind: "canPick", pick: OWN_READY } },
      { verb: "DealShadowTo", target: "attacker" },
    ],
  },

  // 902105 Besieged Courtyard (Battleground). A:1: when the damage on it reaches 5 it is discarded and every ready character, any player's, is exhausted. A:2 (Shadow): the defending player chooses: the attacking enemy makes an additional attack after this one, or 10 damage
  // goes to a Battleground location in play (a player who chooses damage with none in play does nothing).
  {
    id: "902105:forced:1",
    cardCode: "902105",
    lines: ["902105:A:1"],
    timing: "forced",
    trigger: "damaged",
    subject: "self",
    condition: { kind: "damageReached", nth: 5 },
    instructions: [{ verb: "Discard", target: { kind: "self" } }, { verb: "ExhaustEach", pick: { type: "character", control: "any", state: "ready" } }],
  },
  {
    id: "902105:shadow:1",
    cardCode: "902105",
    lines: ["902105:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "attack", instructions: [{ verb: "ImmediateAttack", afterThis: true }] },
          { id: "damage", requires: { kind: "canPick", pick: BATTLEGROUND }, instructions: [{ verb: "Pick", pick: BATTLEGROUND }, { verb: "DamageCard", amount: 10, target: "picked" }] },
        ],
      },
    ],
  },

  // 902106 Walls of Cair Andros (Battleground). A:1: when the damage on it reaches 4 it is discarded and each player assigns 4 damage among the characters he controls. A:2 (Shadow): +X Attack, X the damage on the active location (0 with none).
  {
    id: "902106:forced:1",
    cardCode: "902106",
    lines: ["902106:A:1"],
    timing: "forced",
    trigger: "damaged",
    subject: "self",
    condition: { kind: "damageReached", nth: 4 },
    instructions: [{ verb: "Discard", target: { kind: "self" } }, { verb: "AssignDamage", amount: 4, pick: OWN_CHARACTER, who: "eachSeat" }],
  },
  { id: "902106:shadow:1", cardCode: "902106", lines: ["902106:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { stat: "damage", of: "activeLocation" }, until: "endOfAttack", target: "attacker" }] },

  // 902107 Anduin Wharf (Battleground, Riverland). A:1: when the damage on it reaches 6 it is discarded and the first player reveals 2 cards from the top of the encounter deck. A:2: while it is the active location, ally cards cost 1 more to play from hand (as 02018:A:1).
  {
    id: "902107:forced:1",
    cardCode: "902107",
    lines: ["902107:A:1"],
    timing: "forced",
    trigger: "damaged",
    subject: "self",
    condition: { kind: "damageReached", nth: 6 },
    instructions: [{ verb: "Discard", target: { kind: "self" } }, { verb: "RevealEncounter", who: "firstPlayer", times: 2 }],
  },
  {
    id: "902107:constant:1",
    cardCode: "902107",
    lines: ["902107:A:2"],
    timing: "constant",
    condition: { kind: "sourceIn", zone: "activeLocation" },
    instructions: [{ verb: "IncreaseCost", amount: 1, fromHand: true, pick: { type: "card", control: "any", cardType: "ally" } }],
  },

  // 902108 Ruin and Wroth (Doomed 2 is a keyword). A:2: each enemy in play, in the staging area or engaged, is dealt 2 shadow cards; then 2 damage goes to each Battleground location in play. A:3 (Shadow): the defending player discards an attachment he controls.
  {
    id: "902108:whenRevealed:1",
    cardCode: "902108",
    lines: ["902108:A:2"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Each", pick: ANY_ENEMY, instructions: [{ verb: "DealShadowTo", target: "picked", inPlay: true }] },
      { verb: "Each", pick: ANY_ENEMY, instructions: [{ verb: "DealShadowTo", target: "picked", inPlay: true }] },
      { verb: "DamageEach", amount: 2, pick: BATTLEGROUND },
    ],
  },
  {
    id: "902108:shadow:1",
    cardCode: "902108",
    lines: ["902108:A:3"],
    timing: "shadow",
    instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you" }, when: { kind: "canPick", pick: { type: "attachment", control: "you" } } }, { verb: "DiscardPicked", when: { kind: "canPick", pick: { type: "attachment", control: "you" } } }],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
