import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// The Dread Realm Nightmare (deck 9045, data/printed/nightmare.json). The setup card's lines are the reminder and the recipe (inert). The cards reanimate player cards and use the vocabulary of ../../angmar-awakened/the-dread-realm.ts and the nightmare family (src/rules/families/nightmare/angmar.ts);
// Daechanar's Curse replaces a draw as Iron Shackles does (families/dungeon/deck.ts).
// Rules: mec108.reanimated-dead, mec108.time-x, mec108.side-quests-in-play, rr.replacement-effects, rr.cannot, rr.immune, rr.travel, rr.cost, rr.running-out-of-cards, rr.attachment-cards, rr.step-6-4a, rr.step-6-4-2, rr.lasting-effects, rr.removed-from-game, rr.then, faq.additional-attacks,
// faq.enemy-attacks-outside-combat (data/rules/entries.json); the readings are in docs/scenarios/angmar-awakened/the-dread-realm.md (Nightmare).
const DAECHANAR = "Daechanar";
const POWER_BEYOND_DEATH = "904506";
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ATTACHED: Condition = { kind: "sourceIn", zone: "attached" };
const REANIMATED_ENEMY: PickSpec = { type: "enemy", control: "any", reanimated: true };
const SORCERY_ATTACHMENT: PickSpec = { type: "attachment", control: "any", trait: "Sorcery", allInPlay: true };
const EVENT: PickSpec = { type: "card", control: "any", cardType: "event" };
const CONDITION_ATTACHMENT: Instruction = { verb: "CountsAs", cardType: "attachment", trait: "Condition" };
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const DECK_HAS_CARD: Condition = { kind: "canPick", pick: { type: "card", control: "you", from: "deck" } };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 904502 Silent Guardian. While the first event card a player engaged with it plays each round has resolved, it is reanimated for that player in place of its place in the discard pile (the Forced the Guardian gives, read as the Guardian's own).
  {
    id: "904502:forced:1",
    cardCode: "904502",
    lines: ["904502:A:1"],
    timing: "forced",
    trigger: "eventResolved",
    subject: EVENT,
    condition: { kind: "all", conditions: [{ kind: "sourceIn", zone: "engaged" }, { kind: "engagedWithActor" }, { kind: "eventsPlayedThisRound", max: 1 }] },
    instructions: [{ verb: "Reanimate", from: "card", card: "subject", who: "actor" }],
  },

  // 904503 Necromancer of Carn Dûm. Forced: when it would attack, the attack does not happen (it is used up); the defending player reanimates the top card of his deck and the new Reanimated Dead is dealt each of the Necromancer's shadow cards. With no card in the deck the attack is made.
  {
    id: "904503:forced:1",
    cardCode: "904503",
    lines: ["904503:A:1"],
    timing: "forced",
    trigger: "attacks",
    subject: "self",
    condition: DECK_HAS_CARD,
    instructions: [{ verb: "Reanimate", from: "deckTop", who: "defending" }, { verb: "TransferShadows" }, { verb: "CancelAttack" }],
  },

  // 904504 Inner Sanctum. A:1: while it is in the staging area no progress is placed on it. A:2 (Travel): the top 3 cards of the encounter deck are discarded and the When Revealed effects of the Sorcery cards among them resolve.
  { id: "904504:constant:1", cardCode: "904504", lines: ["904504:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "noProgressPlaced", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "904504:travel:1", cardCode: "904504", lines: ["904504:A:2"], timing: "travel", instructions: [{ verb: "DiscardEncounterTop", count: 3 }, { verb: "ResolveWhenRevealedOf", of: "looked", trait: "Sorcery" }] },

  // 904505 Cursed Halls. A:1: while it is in the staging area every Sorcery attachment in play is immune to player card effects. A:2 (Shadow): until the end of the phase the attacker gets +1 Attack and +1 Defense for each Reanimated Dead engaged with the defending player, counted as the table changes.
  { id: "904505:constant:1", cardCode: "904505", lines: ["904505:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: SORCERY_ATTACHMENT }] },
  {
    id: "904505:shadow:1",
    cardCode: "904505",
    lines: ["904505:A:2"],
    timing: "shadow",
    instructions: [{ verb: "ModifyStat", stat: "attackPerReanimated", amount: 1, until: "endOfPhase", target: "attacker" }, { verb: "ModifyStat", stat: "defensePerReanimated", amount: 1, until: "endOfPhase", target: "attacker" }],
  },

  // 904506 Power Beyond Death (Surge is a keyword). A:2 (When Revealed): it attaches to the main quest card (a Condition attachment) and gives Daechanar +2 Defense while he is in play. A:3 (Shadow): if the attack destroys a character, the card attaches to the main quest card, as its When Revealed effect does.
  { id: "904506:whenRevealed:1", cardCode: POWER_BEYOND_DEATH, lines: ["904506:A:2"], timing: "whenRevealed", instructions: [{ verb: "AttachToQuest", main: true }] },
  { id: "904506:constant:1", cardCode: POWER_BEYOND_DEATH, lines: ["904506:A:2"], timing: "constant", instructions: [CONDITION_ATTACHMENT] },
  { id: "904506:constant:2", cardCode: POWER_BEYOND_DEATH, lines: ["904506:A:2"], timing: "constant", condition: ATTACHED, instructions: [{ verb: "ModifyStat", stat: "defense", amount: 2, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, names: [DAECHANAR] } }] },
  { id: "904506:shadow:1", cardCode: POWER_BEYOND_DEATH, lines: ["904506:A:3"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "AttachCard", to: "mainQuest", code: POWER_BEYOND_DEATH, when: { kind: "x", min: 1 } }] }] },

  // 904507 Daechanar's Curse (Surge is a keyword). When Revealed: it attaches to the top of the first player's deck (a Condition attachment); the next draw from that deck reanimates the cards it would give, and the Curse is discarded (families/dungeon/deck.ts).
  { id: "904507:whenRevealed:1", cardCode: "904507", lines: ["904507:A:2"], timing: "whenRevealed", instructions: [{ verb: "AttachToDeck", who: "firstPlayer" }] },
  { id: "904507:constant:1", cardCode: "904507", lines: ["904507:A:2"], timing: "constant", instructions: [CONDITION_ATTACHMENT] },

  // 904508 All is Lost. A:1 (When Revealed): it attaches to the first player's threat dial (a Condition attachment; copies stack): each time that player attacks a Reanimated Dead he raises his threat by 1. A:2 (Shadow): a Reanimated Dead attacker attacks again after this attack.
  { id: "904508:whenRevealed:1", cardCode: "904508", lines: ["904508:A:1"], timing: "whenRevealed", instructions: [{ verb: "AttachToDial", firstPlayer: true, unlimited: true }] },
  { id: "904508:constant:1", cardCode: "904508", lines: ["904508:A:1"], timing: "constant", instructions: [CONDITION_ATTACHMENT] },
  { id: "904508:triggered:1", cardCode: "904508", lines: ["904508:A:1"], timing: "triggered", trigger: "enemyAttacked", subject: REANIMATED_ENEMY, eventSeat: "you", instructions: [{ verb: "RaiseThreat", amount: 1, who: "actor" }] },
  {
    id: "904508:shadow:1",
    cardCode: "904508",
    lines: ["904508:A:2"],
    timing: "shadow",
    instructions: [{ verb: "ImmediateAttack", afterThis: true, when: { kind: "matches", card: "attacker", pick: REANIMATED_ENEMY } }],
  },

  // 904509 The Witch-king's Gift (side quest). A:1: Time 5. A:2 (Forced): when the last time counter is removed each player reanimates each card in his discard pile (heroes too), then the quest leaves the game. A:3: when it is defeated it goes to the encounter discard pile.
  { id: "904509:constant:1", cardCode: "904509", lines: ["904509:A:1"], timing: "constant", instructions: [{ verb: "Time", amount: 5 }] },
  { id: "904509:forced:1", cardCode: "904509", lines: ["904509:A:2"], timing: "forced", trigger: "lastTimeCounterRemoved", subject: "self", instructions: [EACH_PLAYER([{ verb: "Reanimate", from: "discardAll", who: "actor" }]), { verb: "RemoveSourceFromGame" }] },
  { id: "904509:constant:2", cardCode: "904509", lines: ["904509:A:3"], timing: "constant", instructions: [{ verb: "DiscardWhenDefeated" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
