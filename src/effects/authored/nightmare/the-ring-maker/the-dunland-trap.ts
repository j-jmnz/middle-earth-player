import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// The Dunland Trap Nightmare (deck 9031, data/printed/nightmare.json). The setup card's lines are inert (the recipe is the build's). The Boar Clan enemies read the draw and the destruction of a character, the locations bar optional engagement, damage and Travel, the treacheries
// attack, draw and deal shadow cards. New to the box: the staging Threat of the first player's hand (`RaiseStagingThreat live: firstPlayerHand`) and the topmost enemy of the discard pile put into play (`PutTopmostEnemyFromDiscard`), both in families/ring-maker. The readings are in
// docs/scenarios/the-ring-maker/the-dunland-trap.md (Nightmare).
// Rules: rr.forced, rr.drawing-cards, rr.shadow-effects, rr.step-6-4-2, rr.attacks-outside-the-combat-phase, faq.enemy-attacks-outside-combat, rr.optional-engagement, rr.cannot, rr.travel, rr.cost, rr.surge, rr.engaged, faq.lasting-effects (data/rules/entries.json).
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ENGAGED_DRAW: Condition = { kind: "engagedWithActor" };
const UNDEFENDED: Condition = { kind: "undefended" };
const NOT_UNDEFENDED: Condition = { kind: "undefended", is: false };
// "After X attacks and destroys a character": the character's destruction by the attack names the attacking enemy as the other card; the character's controller, the player the enemy is engaged with, is the actor.
const DESTROYS_A_CHARACTER = { trigger: "characterDestroyedByAttack", subject: { type: "character", control: "any" }, condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", isSource: true } } } as const satisfies Partial<Effect>;
const MY_HERO: PickSpec = { type: "hero", control: "you" };
const A_HERO: Condition = { kind: "canPick", pick: MY_HERO };
const DUNLAND: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Dunland" };
const STAGED_DUNLAND: PickSpec = { type: "enemy", control: "any", stagingOnly: true, trait: "Dunland" };
const ENEMY_IN_STAGING: PickSpec = { type: "enemy", control: "any", stagingOnly: true };
const MY_ENGAGED_ENEMY: PickSpec = { type: "enemy", control: "any", engaged: "you" };
const MY_ENGAGED_COUNT = { count: MY_ENGAGED_ENEMY } as const;

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 903102 Boar Clan Ambusher. A:1: after its attack destroys a character, that character's controller discards a random card from his hand. A:2 (Shadow): once the attack has dealt its damage, the defending player discards a random card from his hand if it destroyed a character.
  { id: "903102:forced:1", cardCode: "903102", lines: ["903102:A:1"], timing: "forced", ...DESTROYS_A_CHARACTER, instructions: [{ verb: "ActAs", who: "sourceEngaged" }, { verb: "DiscardRandomFromHand" }] },
  { id: "903102:shadow:1", cardCode: "903102", lines: ["903102:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "DiscardRandomFromHand", when: { kind: "x", min: 1 } }] }] },

  // 903103 Boar Clan Skirmisher. A:1: after the engaged player draws, he deals 1 damage to a hero he controls (his choice). A:2 (Shadow): the defending player deals 1 damage to a hero he controls, 2 instead if the attack is undefended.
  { id: "903103:forced:1", cardCode: "903103", lines: ["903103:A:1"], timing: "forced", trigger: "cardsDrawn", condition: ENGAGED_DRAW, instructions: [{ verb: "Pick", pick: MY_HERO, when: A_HERO }, { verb: "DamageCard", amount: 1, target: "picked", when: A_HERO }] },
  {
    id: "903103:shadow:1",
    cardCode: "903103",
    lines: ["903103:A:2"],
    timing: "shadow",
    instructions: [
      { verb: "Pick", pick: MY_HERO },
      { verb: "DamageCard", amount: 1, target: "picked", when: NOT_UNDEFENDED },
      { verb: "DamageCard", amount: 2, target: "picked", when: UNDEFENDED },
    ],
  },

  // 903104 Plains of Dunland. A:1: while it is in the staging area each Dunland enemy has 20 less engagement cost (not below 0) and cannot be optionally engaged. A:2 (Travel): the first player engages the enemy in the staging area with the highest Attack (the players cannot travel with none there).
  {
    id: "903104:constant:1",
    cardCode: "903104",
    lines: ["903104:A:1"],
    timing: "constant",
    condition: IN_STAGING,
    instructions: [
      { verb: "ModifyStat", stat: "engagementCost", amount: 20, subtract: true, until: "whileSourceInPlay", holders: DUNLAND },
      { verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay", holders: DUNLAND },
    ],
  },
  { id: "903104:travel:1", cardCode: "903104", lines: ["903104:A:2"], timing: "travel", instructions: [{ verb: "Pick", pick: { ...ENEMY_IN_STAGING, highestAttack: true, who: "firstPlayer" } }, { verb: "Engage", target: "picked" }] },

  // 903105 Munuv Dûv River. A:1: while it is in the staging area, after a player draws he deals 1 shadow card to an enemy engaged with him (his choice), which keeps it for its next attack. A:2 (Shadow): the defending player raises his threat by 1 for each enemy engaged with him.
  {
    id: "903105:forced:1",
    cardCode: "903105",
    lines: ["903105:A:1"],
    timing: "forced",
    trigger: "cardsDrawn",
    condition: IN_STAGING,
    instructions: [{ verb: "Pick", pick: MY_ENGAGED_ENEMY, when: { kind: "canPick", pick: MY_ENGAGED_ENEMY } }, { verb: "DealShadowTo", target: "picked", inPlay: true, when: { kind: "canPick", pick: MY_ENGAGED_ENEMY } }],
  },
  { id: "903105:shadow:1", cardCode: "903105", lines: ["903105:A:2"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: MY_ENGAGED_COUNT, who: "actor" }] },

  // 903106 Hithaeglir Woods. A:1: while it is in the staging area each Dunland enemy there cannot take damage. A:2 (Travel): each Dunland enemy in play is dealt a shadow card (the players cannot travel with too few cards in the encounter deck).
  { id: "903106:constant:1", cardCode: "903106", lines: ["903106:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: STAGED_DUNLAND }] },
  { id: "903106:travel:1", cardCode: "903106", lines: ["903106:A:2"], timing: "travel", instructions: [{ verb: "DealShadowInPlay", trait: "Dunland" }] },

  // 903107 Boar Clan Assault. A:1: each engaged enemy makes an immediate attack; with no attack made it gains surge. A:2 (Shadow): each enemy engaged with the defending player gets +1 Attack until the end of the phase, read live (an enemy that engages him later in the phase gets it too).
  { id: "903107:whenRevealed:1", cardCode: "903107", lines: ["903107:A:1"], timing: "whenRevealed", instructions: [{ verb: "ImmediateAttackEach" }, { verb: "GainSurge", when: { kind: "noneReturned" } }] },
  { id: "903107:shadow:1", cardCode: "903107", lines: ["903107:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfPhase", target: "engagedEnemies" }] },

  // 903108 Stalked by Dunlendings. A:1: each player draws 1 card (the draws are heard after the effect); until the end of the round the total Threat in the staging area is raised by the cards in the first player's hand, read live. A:2 (Shadow): the topmost enemy of the encounter discard pile is put into play engaged with the defending player and is dealt a shadow card.
  { id: "903108:whenRevealed:1", cardCode: "903108", lines: ["903108:A:1"], timing: "whenRevealed", holdsEvents: true, instructions: [EACH_PLAYER([{ verb: "Draw", amount: 1 }]), { verb: "RaiseStagingThreat", until: "endOfRound", live: "firstPlayerHand" }] },
  { id: "903108:shadow:1", cardCode: "903108", lines: ["903108:A:2"], timing: "shadow", instructions: [{ verb: "PutTopmostEnemyFromDiscard", dealShadow: true }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
