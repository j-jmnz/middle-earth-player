import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { copyLine, withCopies } from "../reprint.ts";

// Records for Under the Ash Mountains (Vengeance of Mordor part 7, standalone, no campaign card): the two quest stages, the three encounter side quests, and the sets Under the Ash Mountains and Twisted Tunnels (the Twisted Tunnels cards, 21061 to 21065, are read in the-temple-of-doom.ts). Every line is read from the
// scan ledger (data/printed/vengeance-of-mordor.json). The readings are in docs/scenarios/vengeance-of-mordor/under-the-ash-mountains.md; the vocabulary the scenario adds (TrimDeck, PickSideQuestInEncounter, ShuffleUnderIntoDecks, EliminateIfDeckEmpty, the flags noEventShuffle and questProgressCapMain, the `exhaust` of AssignDamage) is in
// src/catalog/families/mordor.ts and south.ts.
// Rules: rr.damage, rr.forced, rr.cannot, rr.reveal, rr.travel, rr.search, rr.shadow-effects, rr.running-out-of-cards, rr.player-elimination, rr.quest-cards-quest-deck, rr.attacks-outside-the-combat-phase, rr.staging-area (data/rules/entries.json).
const PATROL = "22099";
const TUNNELS = "22092";
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
// "X is 1 more than the number of quest cards in play" (22099:A:1, 22100:A:1, 22105:A:1, the end of the round of both stages): the main quest card and each side quest in play, plus 1.
const X = { questCards: true, plus: 1 } as const;
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const A_LOCATION: PickSpec = { type: "location", control: "any" };
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
// "If this attack destroys a character": the attack's X is the characters it destroyed.
const DESTROYED_A_CHARACTER: Condition = { kind: "x", min: 1 };
const TOP_OF_DISCARD: PickSpec = { type: "card", control: "you", from: "discard", top: 1 };
const HAS_ATTACHMENT: PickSpec = { type: "attachment", control: "you" };
const DECK_HAS_A_CARD: Condition = { kind: "canPick", pick: { type: "card", control: "you", from: "deck" } };
// "Each player discards X cards from the top of his deck ... If a player has no cards left in his deck, he is eliminated from the game" (22106:B:2, 22107:B:2): one Forced effect, the elimination after the discard of each player.
const END_OF_ROUND_DISCARD = (code: string): Effect => ({
  id: `${code}:forced:1`,
  cardCode: code,
  lines: [`${code}:B:2`],
  timing: "forced",
  trigger: "endOfRound",
  instructions: [EACH_PLAYER([{ verb: "DiscardFromDeck", amount: X, announce: true }, { verb: "EliminateIfDeckEmpty" }])],
});
const NO_EVENT_SHUFFLE = (code: string): Effect => ({ id: `${code}:constant:1`, cardCode: code, lines: [`${code}:B:1`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noEventShuffle", amount: 1, until: "whileSourceInPlay", target: "table" }] });

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies([
  // 22092 The Tunnels of Torech Gorgor (encounter side quest). The text of a quest card in play is active in the staging area too (faq.side-quest-current-quest-text). The players must travel when able; each active location explored puts 1 resource here; no progress is placed here without 3.
  { id: "22092:constant:1", cardCode: TUNNELS, lines: ["22092:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "mustTravel", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "22092:forced:1", cardCode: TUNNELS, lines: ["22092:A:2"], timing: "forced", trigger: "activeExplored", subject: A_LOCATION, instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "self" }] },
  { id: "22092:constant:2", cardCode: TUNNELS, lines: ["22092:A:3"], timing: "constant", condition: { kind: "not", condition: { kind: "tokens", code: TUNNELS, min: 3 } }, instructions: [{ verb: "ModifyStat", stat: "noProgressPlaced", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 22093 A Haunt for Beasts. Each enemy takes no more than 4 damage each round; while an enemy is in the staging area this quest cannot be chosen as the current quest.
  { id: "22093:constant:1", cardCode: "22093", lines: ["22093:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "damageCap", amount: 4, until: "whileSourceInPlay", target: "enemies" }] },
  { id: "22093:constant:2", cardCode: "22093", lines: ["22093:A:2"], timing: "constant", condition: { kind: "canPick", pick: { type: "enemy", control: "any", stagingOnly: true } }, instructions: [{ verb: "ModifyStat", stat: "cannotBeCurrentQuest", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 22094 Overwhelming Darkness. Forced: after a player plays a card from his hand he discards the top card of his deck. Response: when it is defeated each player shuffles the top 3 cards of his discard pile into his deck.
  { id: "22094:forced:1", cardCode: "22094", lines: ["22094:A:1"], timing: "forced", trigger: "played", subject: { type: "card", control: "any" }, eventSeat: "you", fromHand: true, instructions: [{ verb: "DiscardFromDeck", amount: 1 }] },
  {
    id: "22094:response:1",
    cardCode: "22094",
    lines: ["22094:A:2"],
    timing: "response",
    trigger: "questDefeated",
    subject: "self",
    // Offered only when some player's discard pile holds a card (the quest card is no player card: the engine does not read its idle options).
    condition: { kind: "canPick", pick: { type: "card", control: "any", from: "discard" } },
    instructions: [EACH_PLAYER([{ verb: "Each", pick: { type: "card", control: "you", from: "discard", top: 3 }, instructions: [{ verb: "MoveCard", to: "deckShuffle" }] }])],
  },

  // 22095 Nameless Beast. Forced: when it attacks you, discard the top card of your deck; it gets +X Attack for this attack, X that card's cost. Shadow: the attacking enemy gets +X Attack, X the cost of the top card of your discard pile.
  { id: "22095:forced:1", cardCode: "22095", lines: ["22095:A:1"], timing: "forced", trigger: "attacks", subject: "self", instructions: [{ verb: "DiscardFromDeck", amount: 1 }, { verb: "ModifyStat", stat: "attack", amount: { discarded: "cost" }, until: "endOfAttack", target: "self" }] },
  {
    id: "22095:shadow:1",
    cardCode: "22095",
    lines: ["22095:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Pick", pick: TOP_OF_DISCARD }, { verb: "ModifyStat", stat: "attack", amount: { stat: "cost", of: "picked" }, until: "endOfAttack", target: "attacker", when: { kind: "canPick", pick: TOP_OF_DISCARD } }],
  },

  // 22096 Mordor Cave Troll (Cannot have attachments is read in 22096:A:1). Forced: after it attacks and destroys a character, discard a card from the top of your deck for each point of excess damage (the ruling of Stone-troll, 18049:A:2).
  {
    id: "22096:forced:1",
    cardCode: "22096",
    lines: ["22096:A:2"],
    timing: "forced",
    trigger: "characterDestroyedByAttack",
    subject: { type: "character", control: "any" },
    eventSeat: "you",
    condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", isSource: true } },
    instructions: [{ verb: "DiscardFromDeck", amount: { excessOf: "subject" } }],
  },

  // 22097 Ash Mountain Werewolf. Forced: after it attacks you, discard the top card of your deck, the top 2 instead if the attack destroyed a character. Shadow: if the attack destroys a character, discard the top 2 cards of your deck.
  { id: "22097:forced:1", cardCode: "22097", lines: ["22097:A:1"], timing: "forced", trigger: "attacks", subject: "self", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "DiscardFromDeck", amount: { x: true, plus: 1, limit: 2 } }] }] },
  { id: "22097:shadow:1", cardCode: "22097", lines: ["22097:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "DiscardFromDeck", amount: 2, when: DESTROYED_A_CHARACTER }] }] },

  // 22098 Spawn of Shelob. Forced: after it engages you, either discard the top card of your deck or it gets +2 Attack until the end of the round. Shadow: exhaust a character you control.
  {
    id: "22098:forced:1",
    cardCode: "22098",
    lines: ["22098:A:2"],
    timing: "forced",
    trigger: "engaged",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "discard", requires: DECK_HAS_A_CARD, instructions: [{ verb: "DiscardFromDeck", amount: 1 }] },
          { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfRound", target: "self" }] },
        ],
      },
    ],
  },
  { id: "22098:shadow:1", cardCode: "22098", lines: ["22098:A:3"], timing: "shadow", instructions: [{ verb: "Pick", pick: READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" }, when: { kind: "canPick", pick: READY_CHARACTER } }] },

  // 22099 Torech Gorgor Patrol. Its Threat is X, 1 more than the quest cards in play. While it is in the staging area no more than 5 progress is placed on the main quest each round (a current side quest takes progress with no cap; progress an effect places on the main quest card while a side quest is current is capped and counted). Forced: after it engages a player, it makes an attack.
  { id: "22099:constant:1", cardCode: PATROL, lines: ["22099:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: X, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "22099:constant:2",
    cardCode: PATROL,
    lines: ["22099:A:2"],
    timing: "constant",
    condition: IN_STAGING,
    instructions: [{ verb: "ModifyStat", stat: "questProgressCap", amount: 5, until: "whileSourceInPlay", target: "table" }, { verb: "ModifyStat", stat: "questProgressCapMain", amount: 1, until: "whileSourceInPlay", target: "table" }],
  },
  { id: "22099:forced:1", cardCode: PATROL, lines: ["22099:A:3"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "ImmediateAttack" }] },

  // 22100 Fiery Chasm. Its Threat is X as the Patrol's. Forced: when it is explored, discard the top X cards of your deck (the first player's: the line names no player).
  copyLine("22099:A:1", "22100:A:1"),
  { id: "22100:forced:1", cardCode: "22100", lines: ["22100:A:2"], timing: "forced", trigger: "locationExplored", subject: "self", instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "DiscardFromDeck", amount: X }] },

  // 22101 Hideous Deeps. When Revealed: each player places the top 3 cards of his deck facedown under it. Forced: when it is explored as the active location the cards go into their owners' decks, shuffled; a Deeps that leaves play any other way gives them to their owners' discard piles (the settle sweep, families/mordor/deck.ts).
  { id: "22101:whenRevealed:1", cardCode: "22101", lines: ["22101:A:1"], timing: "whenRevealed", instructions: [EACH_PLAYER([{ verb: "PutUnderDial", count: 3, underCard: true }])] },
  { id: "22101:forced:1", cardCode: "22101", lines: ["22101:A:2"], timing: "forced", trigger: "activeExplored", subject: "self", instructions: [{ verb: "ShuffleUnderIntoDecks" }] },

  // 22102 Orc Passage. While it is in the staging area encounter card effects cannot be canceled. Forced: when it is explored, search the encounter deck and discard pile for a Torech Gorgor Patrol and add it to the staging area.
  { id: "22102:constant:1", cardCode: "22102", lines: ["22102:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "encounterUncancelable", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "22102:forced:1", cardCode: "22102", lines: ["22102:A:2"], timing: "forced", trigger: "locationExplored", subject: "self", instructions: [{ verb: "SearchToStaging", code: PATROL, noVictory: true }, { verb: "ShuffleEncounterDeck" }] },

  // 22103 Ransacked Supplies. When Revealed: each player discards the top card of his deck; until the end of the phase the Threat in the staging area rises by the total cost of the cards. Shadow: discard an attachment you control; if the attack destroys a character, another.
  { id: "22103:whenRevealed:1", cardCode: "22103", lines: ["22103:A:1"], timing: "whenRevealed", instructions: [EACH_PLAYER([{ verb: "DiscardFromDeck", amount: 1 }]), { verb: "RaiseStagingThreat", amount: { discarded: "cost" }, until: "endOfPhase" }] },
  {
    id: "22103:shadow:1",
    cardCode: "22103",
    lines: ["22103:A:2"],
    timing: "shadow",
    instructions: [
      { verb: "Pick", pick: HAS_ATTACHMENT },
      { verb: "Discard", target: { kind: "picked" }, when: { kind: "canPick", pick: HAS_ATTACHMENT } },
      { verb: "AfterAttack", instructions: [{ verb: "Pick", pick: HAS_ATTACHMENT, when: DESTROYED_A_CHARACTER }, { verb: "Discard", target: { kind: "picked" }, when: { kind: "all", conditions: [DESTROYED_A_CHARACTER, { kind: "canPick", pick: HAS_ATTACHMENT }] } }] },
    ],
  },

  // 22104 Burning Reek. When Revealed: each player discards 1 card from the top of his deck for each character he controls. Shadow: either discard the top 2 cards of your deck or return the attacking enemy to the staging area after the attack.
  { id: "22104:whenRevealed:1", cardCode: "22104", lines: ["22104:A:2"], timing: "whenRevealed", instructions: [EACH_PLAYER([{ verb: "DiscardFromDeck", amount: { count: MY_CHARACTER } }])] },
  {
    id: "22104:shadow:1",
    cardCode: "22104",
    lines: ["22104:A:3"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "discard", requires: DECK_HAS_A_CARD, instructions: [{ verb: "DiscardFromDeck", amount: 2 }] },
          { id: "staging", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] }] },
        ],
      },
    ],
  },

  // 22105 Writhing Shadows. When Revealed: each player assigns X damage among the characters he controls and each character damaged is exhausted. Shadow: the attacking enemy makes an additional attack against you.
  { id: "22105:whenRevealed:1", cardCode: "22105", lines: ["22105:A:1"], timing: "whenRevealed", instructions: [{ verb: "AssignDamage", amount: X, pick: MY_CHARACTER, who: "eachSeat", exhaust: true }] },
  { id: "22105:shadow:1", cardCode: "22105", lines: ["22105:A:2"], timing: "shadow", instructions: [{ verb: "ImmediateAttack", afterThis: true }] },

  // 22106 Passage into Mordor (stage 1). Setup (after the opening hands, ALeP 3.354): each deck is trimmed to 40 cards, each other player adds 1 different location, the encounter deck is shuffled and cards are discarded until a side quest is, which is revealed; the discard pile is shuffled back.
  // The first player's Torech Gorgor Patrol is placed by the staging pile. Side B: events cannot shuffle a discard pile into a deck. At the end of the round each player discards X cards and a player with no card left is eliminated (ALeP 3.356).
  {
    id: "22106:setup:1",
    cardCode: "22106",
    lines: ["22106:A:1"],
    timing: "setup",
    instructions: [
      EACH_PLAYER([{ verb: "TrimDeck", count: 40 }]),
      EACH_PLAYER([{ verb: "SearchMove", type: "location", to: "staging", different: true, when: { kind: "not", condition: { kind: "firstPlayer" } } }]),
      { verb: "ShuffleEncounterDeck" },
      { verb: "DiscardUntil", type: "encounter-side-quest" },
      { verb: "RevealCard" },
      { verb: "ShuffleEncounterDiscard" },
    ],
  },
  NO_EVENT_SHUFFLE("22106"),
  END_OF_ROUND_DISCARD("22106"),

  // 22107 An Evil Place (stage 2). When Revealed: an encounter side quest is searched for and revealed, the discard pile is shuffled into the encounter deck and cards are discarded until as many enemies as players are, which are added to the staging area. Side B as stage 1; defeating it wins the game.
  {
    id: "22107:whenRevealed:1",
    cardCode: "22107",
    lines: ["22107:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "PickSideQuestInEncounter" }, { verb: "RevealCard" }, { verb: "ShuffleEncounterDiscard" }, { verb: "DiscardUntilEnemies", perPlayer: 1, to: "staging" }],
  },
  NO_EVENT_SHUFFLE("22107"),
  END_OF_ROUND_DISCARD("22107"),
  { id: "22107:questResolution:1", cardCode: "22107", lines: ["22107:B:3"], timing: "questResolution", instructions: [{ verb: "WinGame" }] },
]);

export const AUTHORED_REPLACES: readonly string[] = [];
