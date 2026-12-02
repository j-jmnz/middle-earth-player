import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// The Uruk-hai Nightmare (deck 9067, data/printed/nightmare.json). The setup card makes each Captive immune to player card effects, sets Mauhúr aside and adds him to the staging area when the players advance to stage 2A. Most of the deck raises the pursuit value
// (mec112.pursuit, families/pursuit): Mauhúr and the Orc of the White Hand after they attack, Wold of Rohan by an Action, Enchanted Land when an encounter effect is canceled, Uglúk's Command and Orc-draught as a choice. Lugdush shields the other enemies while he is
// engaged. The Uruk's Trail lowers the value once explored; its Travel searches for an Uruk-hai as a cost. The records of the base scenario are in src/effects/authored/the-uruk-hai.ts.
// Rules: mec112.pursuit, mec112.toughness, rr.immune, rr.cancel, rr.travel, rr.search, rr.effects, rr.forced, faq.additional-attacks (data/rules/entries.json); the readings are in docs/scenarios/the-two-towers/the-uruk-hai.md (The Uruk-hai Nightmare).
const MAUHUR = "906702";
// Rescue the Captives, stage 2 of the quest (143070): the stage that is current once the players advance to 2A.
const RESCUE_THE_CAPTIVES = "143070";
const ENEMY_NAMED_UGLUK: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Uglúk"] };
const UNIQUE_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, unique: true };
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ACTIVE: Condition = { kind: "sourceIn", zone: "activeLocation" };
const IN_PLAY: Condition = { kind: "any", conditions: [IN_STAGING, ACTIVE] };
const ATTACKER_IS_UNIQUE: Condition = { kind: "matches", card: "attacker", pick: UNIQUE_ENEMY };
const ATTACKER_CANNOT_TAKE_DAMAGE: Instruction = { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfRound", target: "attacker" };
const A_CHARACTER_OF_YOU: PickSpec = { type: "character", control: "you", state: "ready" };
// "If this attack destroys a character, increase the pursuit value by 1": after the attack, when it destroyed one (the attack's X is the characters it destroyed).
const PURSUIT_IF_DESTROYS: Instruction = { verb: "AfterAttack", instructions: [{ verb: "RaisePursuit", amount: 1, when: { kind: "x", min: 1 } }] };
// "Increase the pursuit value by 1" as one of the options of an either/or.
const PURSUIT = (amount: number) => ({ id: "pursuit", instructions: [{ verb: "RaisePursuit" as const, amount }] });
// "Discard a non-objective attachment you control".
const DISCARD_ATTACHMENT: Instruction[] = [{ verb: "Pick", pick: { type: "attachment", control: "you", nonObjective: true } }, { verb: "DiscardPicked" }];

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 906701 The Uruk-hai Nightmare (setup card). A:2: each Captive is immune to player card effects. A:3: Mauhúr is set aside, out of play. A:4: when the players advance to stage 2A he is added to the staging area (not revealed).
  { id: "906701:constant:1", cardCode: "906701", lines: ["906701:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: { type: "hero", control: "any", captive: "only" } }] },
  { id: "906701:setup:1", cardCode: "906701", lines: ["906701:A:3"], timing: "setup", instructions: [{ verb: "SetAsideFromDeck", code: MAUHUR }] },
  {
    id: "906701:forced:1",
    cardCode: "906701",
    lines: ["906701:A:4"],
    timing: "forced",
    trigger: "stageRevealed",
    condition: { kind: "stageIsCurrent", code: RESCUE_THE_CAPTIVES },
    instructions: [{ verb: "AddSetAsideToStaging", code: MAUHUR }],
  },

  // 906702 Mauhúr (Toughness 1 and Archery 2 are keywords). Forced: after each of his attacks the pursuit value rises by 1.
  { id: "906702:forced:1", cardCode: "906702", lines: ["906702:A:2"], timing: "forced", trigger: "attackResolved", subject: "self", instructions: [{ verb: "RaisePursuit", amount: 1 }] },

  // 906703 Lugdush. While he is engaged with a player no other enemy takes damage, in the staging area or engaged. Shadow: a unique attacking enemy cannot take damage until the end of the round.
  {
    id: "906703:constant:1",
    cardCode: "906703",
    lines: ["906703:A:2"],
    timing: "constant",
    condition: { kind: "sourceIn", zone: "engaged" },
    instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, other: true } }],
  },
  { id: "906703:shadow:1", cardCode: "906703", lines: ["906703:A:3"], timing: "shadow", instructions: [{ ...ATTACKER_CANNOT_TAKE_DAMAGE, when: ATTACKER_IS_UNIQUE }] },

  // 906704 Orc of the White Hand. Forced: after it attacks and destroys a character the pursuit value rises by 1. Shadow: the same, when this attack destroys a character.
  { id: "906704:forced:1", cardCode: "906704", lines: ["906704:A:2"], timing: "forced", trigger: "attackResolved", subject: "self", condition: { kind: "attackDestroyed" }, instructions: [{ verb: "RaisePursuit", amount: 1 }] },
  { id: "906704:shadow:1", cardCode: "906704", lines: ["906704:A:3"], timing: "shadow", instructions: [PURSUIT_IF_DESTROYS] },

  // 906705 Wold of Rohan. Action: any player raises the pursuit value by 1 to place 1 progress on it (in the staging area or active). Shadow: discard a non-objective attachment.
  { id: "906705:action:1", cardCode: "906705", lines: ["906705:A:1"], timing: "action", anyPlayer: true, condition: IN_PLAY, instructions: [{ verb: "RaisePursuit", amount: 1 }, { verb: "PlaceProgressOn", amount: 1, target: "self" }] },
  { id: "906705:shadow:1", cardCode: "906705", lines: ["906705:A:2"], timing: "shadow", instructions: DISCARD_ATTACHMENT },

  // 906706 Enchanted Land. Forced: after the effect of an encounter card is canceled (its When Revealed, its Shadow) the pursuit value rises by 1. Shadow: the defending player raises the value by 1, or the attacking enemy cannot take damage until the end of the round.
  { id: "906706:forced:1", cardCode: "906706", lines: ["906706:A:1"], timing: "forced", trigger: "whenRevealedCanceled", condition: IN_PLAY, instructions: [{ verb: "RaisePursuit", amount: 1 }] },
  { id: "906706:forced:2", cardCode: "906706", lines: ["906706:A:1"], timing: "forced", trigger: "shadowCanceled", condition: IN_PLAY, instructions: [{ verb: "RaisePursuit", amount: 1 }] },
  { id: "906706:forced:3", cardCode: "906706", lines: ["906706:A:1"], timing: "forced", trigger: "forcedCanceled", condition: IN_PLAY, instructions: [{ verb: "RaisePursuit", amount: 1 }] },
  { id: "906706:shadow:1", cardCode: "906706", lines: ["906706:A:2"], timing: "shadow", instructions: [{ verb: "Choose", who: "actor", options: [PURSUIT(1), { id: "undamaged", instructions: [ATTACKER_CANNOT_TAKE_DAMAGE] }] }] },

  // 906707 The Uruk's Trail. While active it gains a Response (as The Wold does, 143026:A:1): after it is explored the pursuit value falls by 3. Travel: a non-unique Uruk-hai enemy is searched for in the deck and discard pile as a cost and added to
  // the staging area; the players cannot travel here when none is left (rr.travel); the deck is shuffled.
  { id: "906707:response:1", cardCode: "906707", lines: ["906707:A:1"], timing: "response", trigger: "activeExplored", subject: "self", condition: { kind: "pursuit", min: 1 }, instructions: [{ verb: "LowerPursuit", amount: 3 }] },
  { id: "906707:travel:1", cardCode: "906707", lines: ["906707:A:2"], timing: "travel", instructions: [{ verb: "SearchMove", trait: "Uruk-hai", nonUnique: true, type: "enemy", to: "staging", cost: true }, { verb: "ShuffleEncounterDeck" }] },

  // 906708 Uglúk's Command (Peril). When Revealed: the revealing player raises the pursuit value by 4, or Uglúk (in the staging area) makes an immediate attack against him. Shadow: +X Attack, X the tens digit of the pursuit value.
  {
    id: "906708:whenRevealed:1",
    cardCode: "906708",
    lines: ["906708:A:2"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [PURSUIT(4), { id: "attack", requires: { kind: "canPick", pick: ENEMY_NAMED_UGLUK }, instructions: [{ verb: "Pick", pick: ENEMY_NAMED_UGLUK }, { verb: "AttackFromStaging", orEngaged: true, when: { kind: "canPick", pick: ENEMY_NAMED_UGLUK } }] }],
      },
    ],
  },
  { id: "906708:shadow:1", cardCode: "906708", lines: ["906708:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { pursuit: true, every: 10 }, until: "endOfAttack", target: "attacker" }] },

  // 906709 Orc-draught (Peril, Surge). When Revealed: the revealing player discards an ally he controls, or raises the pursuit value by 1. Shadow: the defending player exhausts a character he controls.
  {
    id: "906709:whenRevealed:1",
    cardCode: "906709",
    lines: ["906709:A:2"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [{ id: "discard", requires: { kind: "canPick", pick: { type: "ally", control: "you" } }, instructions: [{ verb: "Pick", pick: { type: "ally", control: "you" } }, { verb: "DiscardPicked" }] }, PURSUIT(1)],
      },
    ],
  },
  { id: "906709:shadow:1", cardCode: "906709", lines: ["906709:A:3"], timing: "shadow", instructions: [{ verb: "Pick", pick: A_CHARACTER_OF_YOU, when: { kind: "canPick", pick: A_CHARACTER_OF_YOU } }, { verb: "Exhaust", target: { kind: "picked" }, when: { kind: "canPick", pick: A_CHARACTER_OF_YOU } }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
