import type { Effect } from "../../../catalog/boundary.ts";
import { IN_STAGING, MY_CHARACTER, MY_HERO, WHILE, siegeIs } from "./the-siege-of-erebor-shared.ts";

// The seven enemies of The Siege of Erebor (502010 to 502016). Each one lies at the stage its mark names (siege/mark.ts), is revealed there and moves west or east by the moves rule (alep.moves-west-or-east). Readings: docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md (Readings).
// The Besiegers' Toughness 2 is a keyword and needs no record.
// "Forced: At the end of the round, deal 1 damage to the main quest." and "Response: When it is destroyed, remove it from the game and heal 1 damage from the main quest of the stage it was at." The heal comes first, while the card still lies at its stage.
const besieger = (code: string): Effect[] => [
  { id: `${code}:forced:1`, cardCode: code, lines: [`${code}:A:2`], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "DamageMainQuest", amount: 1, quest: "this" }] },
  { id: `${code}:response:1`, cardCode: code, lines: [`${code}:A:3`], timing: "response", trigger: "enemyDestroyed", subject: "self", instructions: [{ verb: "HealMainQuest", amount: 1, quest: "this" }, { verb: "RemoveFromGame", self: true }] },
];

export const ENEMY_RECORDS: readonly Effect[] = [
  // 502010 Dale Besieger and 502011 Erebor Besieger (Toughness 2).
  ...besieger("502010"),
  ...besieger("502011"),

  // 502012 Rhûn Vanguard. A:1 while in a staging area: after an enemy with another name enters this stage's staging area it moves west. A:2 Shadow: the defending player engages it, or it is added to the eastmost staging area.
  {
    id: "502012:forced:1",
    cardCode: "502012",
    lines: ["502012:A:1"],
    timing: "forced",
    trigger: "addedToStaging",
    subject: { type: "enemy", control: "any", exceptNames: ["Rhûn Vanguard"] },
    condition: { kind: "all", conditions: [IN_STAGING, siegeIs("subjectHere")] },
    instructions: [{ verb: "MoveWestOrEast", direction: "west" }],
  },
  { id: "502012:shadow:1", cardCode: "502012", lines: ["502012:A:2"], timing: "shadow", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "engage", instructions: [{ verb: "EngageShadowCard" }] }, { id: "east", instructions: [{ verb: "AddToStage", card: "self", quest: "eastmost" }] }] }] },

  // 502013 Wainriders. A:1 after it enters a staging area 1 damage goes on the main quest of that stage. A:2 at the end of the round, in a staging area, it moves west.
  { id: "502013:forced:1", cardCode: "502013", lines: ["502013:A:1"], timing: "forced", trigger: "addedToStaging", subject: "self", instructions: [{ verb: "DamageMainQuest", amount: 1, quest: "this" }] },
  { id: "502013:forced:2", cardCode: "502013", lines: ["502013:A:2"], timing: "forced", trigger: "endOfRound", condition: IN_STAGING, instructions: [{ verb: "MoveWestOrEast", direction: "west" }] },

  // 502014 Rhûn Rearguard. A:1 X is the stage number of the main quest (the card prints X for Threat, Attack and Defense).
  {
    id: "502014:constant:1",
    cardCode: "502014",
    lines: ["502014:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "threat", amount: { siegeStage: true }, ...WHILE, target: "self" },
      { verb: "ModifyStat", stat: "attack", amount: { siegeStage: true }, ...WHILE, target: "self" },
      { verb: "ModifyStat", stat: "defense", amount: { siegeStage: true }, ...WHILE, target: "self" },
    ],
  },

  // 502015 Balchoth Avenger. A:1 after it attacks and damages a character you control: it moves west, or 4 damage goes on 1 hero you control.
  {
    id: "502015:forced:1",
    cardCode: "502015",
    lines: ["502015:A:1"],
    timing: "forced",
    trigger: "attackDamagedCharacter",
    subject: "self",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "west", requires: siegeIs("westOfHere"), instructions: [{ verb: "MoveWestOrEast", direction: "west" }] }, { id: "damage", requires: { kind: "canPick", pick: MY_HERO }, instructions: [{ verb: "Pick", pick: MY_HERO }, { verb: "DamageCard", amount: 4, target: "picked" }] }] }],
  },

  // 502016 Easterling Archer. A:1 Archery X, A:2 X is the stage number of the main quest. A:3 Shadow: X damage among the characters you control, X the stage number of the main quest.
  { id: "502016:constant:1", cardCode: "502016", lines: ["502016:A:1", "502016:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "archeryBonus", amount: { siegeStage: true }, ...WHILE, target: "self" }] },
  { id: "502016:shadow:1", cardCode: "502016", lines: ["502016:A:3"], timing: "shadow", instructions: [{ verb: "AssignDamage", amount: { siegeStage: true }, pick: MY_CHARACTER }] },
];
