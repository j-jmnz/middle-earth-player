import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// Deadmen's Dike Nightmare (deck 9039, data/printed/nightmare.json). The setup card's recipe and reminder are inert. Its deck cap of 50 is read as the Mordor box's player-deck limit (LimitDeckSize, cards removed from the game); its Setup puts one Cursed Dead for each player into the encounter discard pile. The deck-discard, Undead and
// elimination vocabulary is the scenario's (../angmar-awakened/deadmens-dike.ts): a player with an empty deck is eliminated by the stage. The readings are in docs/scenarios/angmar-awakened/deadmens-dike.md (Nightmare).
// Rules: mec108.side-quests, rr.search, rr.setup, rr.damage, rr.defending-player, rr.effects, rr.travel, rr.cancel, rr.ready, rr.player-elimination, rr.deckbuilding, rr.step-6-4-2, rr.step-6-4-3, faq.cancel-encounter-effect, faq.triggering-forced-effects (data/rules/entries.json).
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ACTIVE: Condition = { kind: "sourceIn", zone: "activeLocation" };
// Each Undead enemy engaged with the defending player (the attacker included).
const MY_UNDEAD: PickSpec = { type: "enemy", control: "any", trait: "Undead", engaged: "you" };
// A lasting effect on "each Undead enemy engaged with you": read as the stat is, for the enemies engaged with the defending player now and later (faq.lasting-effects).
const ENGAGED_WITH_ME: Condition = { kind: "holderEngaged" };
const MY_DECK_CARD: PickSpec = { type: "card", control: "you", from: "deck" };
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const ATTACKER_PLUS = (amount: number): Instruction => ({ verb: "ModifyStat", stat: "attack", amount, until: "endOfAttack", target: "attacker" });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 903919 Deadmen's Dike Nightmare (setup card). A:2: no deck may hold more than 50 cards; a deck and hand over it are brought down to 50 at the Setup, the cards beyond 50 taken from the top of the shuffled deck and removed from the game, never discarded (the discard pile is read by other cards; rr.deckbuilding; the loadout screen does not refuse such a deck yet). A:3 (Setup): each player in turn, the first player first, searches the encounter deck (the Nightmare Cursed Dead included) for a copy of
  // Cursed Dead and puts it in the encounter discard pile; the deck is shuffled once.
  { id: "903919:setup:1", cardCode: "903919", lines: ["903919:A:2"], timing: "setup", instructions: [EACH_PLAYER([{ verb: "LimitDeckSize", max: 50, outOfGame: true }])] },
  { id: "903919:setup:2", cardCode: "903919", lines: ["903919:A:3"], timing: "setup", instructions: [EACH_PLAYER([{ verb: "SearchMove", title: "Cursed Dead", to: "encounterDiscard", deckOnly: true }]), { verb: "ShuffleEncounterDeck" }] },

  // 903920 Undead Horde (Cannot have attachments is a template). A:2: each point of combat damage it deals beyond the remaining hit points of the character it damages makes the defending player discard 1 card from the top of his deck once the attack ends.
  { id: "903920:constant:2", cardCode: "903920", lines: ["903920:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "excessDiscards", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 903921 Cursed Dead. A:1: every copy of Cursed Dead in the encounter discard pile (either printing) is put into play in the staging area, not revealed. A:2 (Shadow): +1 Attack, +1 more with a copy of the defending character in its owner's discard pile.
  { id: "903921:whenRevealed:1", cardCode: "903921", lines: ["903921:A:1"], timing: "whenRevealed", instructions: [{ verb: "SearchMove", title: "Cursed Dead", to: "staging", each: true, discardOnly: true }] },
  {
    id: "903921:shadow:1",
    cardCode: "903921",
    lines: ["903921:A:2"],
    timing: "shadow",
    instructions: [ATTACKER_PLUS(1), { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker", when: { kind: "matches", card: "defender", pick: { type: "character", control: "any", copyInDiscard: "owner" } } }],
  },

  // 903922 Palace Ruins. A:1: Action, any player, once a phase: the player discards the top X cards of his deck (up to the cards in it) and its Threat falls by X until the end of the phase (offered while it has Threat and the player has a card). A:2 (Shadow): the defending player discards 1 card from the top of his deck for each Undead enemy engaged with him, the attacker included.
  {
    id: "903922:action:1",
    cardCode: "903922",
    lines: ["903922:A:1"],
    timing: "action",
    anyPlayer: true,
    limit: "oncePerPhase",
    condition: { kind: "all", conditions: [{ kind: "less", left: 0, right: { stat: "threat", of: "self" } }, { kind: "canPick", pick: MY_DECK_CARD }] },
    instructions: [
      { verb: "ChooseX", min: 1, max: [{ count: MY_DECK_CARD }] },
      { verb: "DiscardFromDeck", amount: { x: true } },
      { verb: "ModifyStat", stat: "threat", amount: { x: true }, subtract: true, until: "endOfPhase", target: "self" },
    ],
  },
  { id: "903922:shadow:1", cardCode: "903922", lines: ["903922:A:2"], timing: "shadow", instructions: [{ verb: "DiscardFromDeck", amount: { count: MY_UNDEAD } }] },

  // 903923 Fornost Street. A:1: in the staging area, each other Fornost location in play gets +1 Threat. A:2 (Travel): the topmost enemy of the encounter discard pile returns to the staging area (a cost: no enemy there, no travel). A:3 (Shadow): each Undead enemy engaged with the defending player, the attacker included, gets +1 Attack and +1 Defense until the end of the phase.
  { id: "903923:constant:1", cardCode: "903923", lines: ["903923:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: { type: "location", control: "any", staging: true, trait: "Fornost", notSource: true } }] },
  { id: "903923:travel:1", cardCode: "903923", lines: ["903923:A:2"], timing: "travel", instructions: [{ verb: "PickDiscardTop", types: ["enemy"] }, { verb: "MoveEncounterCard", card: "picked", to: "staging" }] },
  {
    id: "903923:shadow:1",
    cardCode: "903923",
    lines: ["903923:A:3"],
    timing: "shadow",
    instructions: [
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfPhase", target: "enemies", trait: "Undead", when: ENGAGED_WITH_ME },
      { verb: "ModifyStat", stat: "defense", amount: 1, until: "endOfPhase", target: "enemies", trait: "Undead", when: ENGAGED_WITH_ME },
    ],
  },

  // 903924 Decrepit City. A:1: while it is the active location the When Revealed effects of encounter cards cannot be canceled (the card itself and Shadow effects can). A:2 (Shadow): the defending player either discards 3 cards from the top of his deck (all that are left; offered with a card in it) or the attack is considered undefended (offered only when the attack has a defender: an undefended attack cannot change by treating it so, rr.effects).
  { id: "903924:constant:1", cardCode: "903924", lines: ["903924:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "Uncancelable", whenRevealed: true }] },
  {
    id: "903924:shadow:1",
    cardCode: "903924",
    lines: ["903924:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "discard", requires: { kind: "canPick", pick: MY_DECK_CARD }, instructions: [{ verb: "DiscardFromDeck", amount: 3 }] }, { id: "undefended", requires: { kind: "undefended", is: false }, instructions: [{ verb: "ConsiderUndefended" }] }] }],
  },

  // 903925 Paralyzing Fear (Surge is a keyword). A:2: When Revealed it is attached to a hero (the first player chooses, any player's, one that carries a copy included: no rule bars a second copy) and that hero is exhausted; it counts as a Condition attachment: each time the hero would ready, its controller decides: he discards a card from the top of his deck and it readies, or it does not ready (the refresh phase asks him; a card effect that would ready it does nothing, as the engine cannot ask in the middle of an effect and never discards for him: rr.ownership-and-control, rr.player-elimination).
  { id: "903925:whenRevealed:1", cardCode: "903925", lines: ["903925:A:2"], timing: "whenRevealed", instructions: [{ verb: "AttachSelf", to: { kind: "hero", control: "any", unlimited: true } }, { verb: "Exhaust", target: { kind: "ref", ref: "host" } }] },
  {
    id: "903925:constant:1",
    cardCode: "903925",
    lines: ["903925:A:2"],
    timing: "constant",
    instructions: [
      { verb: "CountsAs", cardType: "attachment", trait: "Condition" },
      { verb: "ModifyStat", stat: "doesNotReady", amount: 1, until: "whileSourceInPlay", target: "host" },
      { verb: "ModifyStat", stat: "readyDiscards", amount: 1, until: "whileSourceInPlay", target: "host" },
    ],
  },

  // 903926 Curse of Angmar (Doomed 1 is a keyword). A:2: each player discards each card in his hand with the title of a card in his own discard pile; with no card discarded by any player it gains surge.
  {
    id: "903926:whenRevealed:1",
    cardCode: "903926",
    lines: ["903926:A:2"],
    timing: "whenRevealed",
    instructions: [EACH_PLAYER([{ verb: "DiscardEach", pick: { type: "card", control: "you", from: "hand", copyInDiscard: true } }]), { verb: "GainSurge", when: { kind: "noneDiscarded" } }],
  },

  // 903927 Gather Your Courage (side quest, 8 quest points; Surge is a keyword). A:2: each player places the top 8 cards of his deck (all, with fewer) facedown under it, out of play and still his. A:3: when it is defeated each card under it is shuffled into its owner's deck.
  { id: "903927:whenRevealed:1", cardCode: "903927", lines: ["903927:A:2"], timing: "whenRevealed", instructions: [EACH_PLAYER([{ verb: "PlaceDeckCardsUnder", count: 8, underSelf: true }])] },
  { id: "903927:forced:1", cardCode: "903927", lines: ["903927:A:3"], timing: "forced", trigger: "questDefeated", subject: "self", instructions: [{ verb: "ShuffleUnderIntoDecks" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
