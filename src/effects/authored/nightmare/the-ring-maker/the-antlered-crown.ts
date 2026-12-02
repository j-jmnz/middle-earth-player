import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// The Antlered Crown Nightmare (deck 9036, data/printed/nightmare.json). The setup card protects locations that hold time counters from player card effects; side B is the recipe the build applies (its lines are inert), and Dunlending Horde joins the Raven deck (pile `encounterDeck2`). The cards use the Raven deck
// and the time verbs of The Antlered Crown (src/effects/authored/the-ring-maker/the-antlered-crown.ts). The readings are in docs/scenarios/the-ring-maker/the-antlered-crown.md (Nightmare).
// Rules: rm.raven-deck, rm.time-x, faq.reveal-and-add, rr.forced, rr.cannot, rr.first-player, rr.defending-player, rr.shadow-effects, rr.effects, rr.cancel, rr.lasting-effects (data/rules/entries.json).
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const LOCATION_WITH_COUNTER: PickSpec = { type: "location", control: "any", staging: true, timeCounter: true };
const HAS_COUNTER: Condition = { kind: "canPick", pick: LOCATION_WITH_COUNTER };
// "Remove 1 time counter from a location in play": the first player chooses the location (the locations in the staging area and the active location).
const REMOVE_ONE: Instruction = { verb: "RemoveTimeCounters", target: "locations", amount: 1, distribute: "firstPlayer" };
const ENGAGED_WITH_DRAWER: Condition = { kind: "engagedWithActor" };

// A location's Time X and its Forced effect after the last counter, one printed line each (the Time line and the Forced line).
const location = (code: string, amount: number, forced: Instruction[], timeLine: string, forcedLine: string): Effect[] => [
  { id: `${code}:constant:1`, cardCode: code, lines: [timeLine], timing: "constant", instructions: [{ verb: "Time", amount }] },
  { id: `${code}:forced:1`, cardCode: code, lines: [forcedLine], timing: "forced", trigger: "lastTimeCounterRemoved", subject: "self", instructions: forced },
];

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 903601 setup card. A:2: a location holding a time counter cannot be discarded from play by a player card effect.
  { id: "903601:constant:1", cardCode: "903601", lines: ["903601:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotBeDiscardedByPlayer", amount: 1, until: "whileSourceInPlay", holders: LOCATION_WITH_COUNTER }] },

  // 903602 Dunlending Horde. A:1: no attachments, and no damage but combat damage. A:2: after the player it is engaged with draws cards, all its damage is healed.
  { id: "903602:constant:1", cardCode: "903602", lines: ["903602:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotHaveAttachments", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "cannotTakeNonCombatDamage", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "903602:forced:1", cardCode: "903602", lines: ["903602:A:2"], timing: "forced", trigger: "cardsDrawn", condition: ENGAGED_WITH_DRAWER, instructions: [{ verb: "Heal", all: true, target: "self" }] },

  // 903603 Raven Clan Elite. When Revealed: the first player chooses to remove 1 time counter from a location in play (offered while one holds a counter) or to have the Elite attack him.
  {
    id: "903603:whenRevealed:1",
    cardCode: "903603",
    lines: ["903603:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "time", requires: HAS_COUNTER, instructions: [REMOVE_ONE] }, { id: "attack", instructions: [{ verb: "AttackFirstPlayer" }] }] }],
  },

  // 903604 Raven Clan Druid. A:1: after the player it is engaged with draws cards, 1 time counter comes off a location in play, the first player's choice. Shadow: the attacker gets +X Attack, X the Time X value of the active location.
  { id: "903604:forced:1", cardCode: "903604", lines: ["903604:A:1"], timing: "forced", trigger: "cardsDrawn", condition: ENGAGED_WITH_DRAWER, instructions: [REMOVE_ONE] },
  { id: "903604:shadow:1", cardCode: "903604", lines: ["903604:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { timeOfActive: true }, until: "endOfAttack", target: "attacker" }] },

  // 903605 Raven Stronghold. Time 3. After the last counter each player in turn reveals the top card of the Raven deck and adds it to the staging area. When it is explored the top Raven card is added to the staging area (not revealed).
  ...location("903605", 3, [EACH_PLAYER([{ verb: "AddFromPile", pile: "raven", to: "staging", reveal: true }])], "903605:A:1", "903605:A:2"),
  { id: "903605:forced:2", cardCode: "903605", lines: ["903605:A:3"], timing: "forced", trigger: "locationExplored", subject: "self", instructions: [{ verb: "AddFromPile", pile: "raven", to: "staging" }] },

  // 903606 Highlands of Dunland. Time 2. After the last counter each enemy engaged with a player returns to the staging area. Shadow: the defending player chooses to remove 1 time counter from a location in play or to return the attacker to the staging area after the attack (offered while the attacker is not in the staging area: an attack made from there leaves nothing to return). The effect left for the end of the attack runs for the attacking enemy as its source, so the attacker is `self` there: the attack in progress is over by then.
  ...location("903606", 2, [{ verb: "Each", pick: { type: "enemy", control: "any", staging: true }, instructions: [{ verb: "ReturnToStaging", target: { kind: "picked" } }] }], "903606:A:1", "903606:A:2"),
  {
    id: "903606:shadow:1",
    cardCode: "903606",
    lines: ["903606:A:3"],
    timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "time", requires: HAS_COUNTER, instructions: [REMOVE_ONE] }, { id: "return", requires: { kind: "matches", card: "attacker", inStaging: false }, instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] }] }] }],
  },

  // 903607 Raven Talisman. When Revealed: each player draws 1 card; until the end of the round the total Threat in the staging area is raised by 1 for each card in the first player's hand, counted live. Shadow: +1 Attack; a character the attack destroys makes the defending player discard his hand and draw 3 cards.
  { id: "903607:whenRevealed:1", cardCode: "903607", lines: ["903607:A:1"], timing: "whenRevealed", instructions: [EACH_PLAYER([{ verb: "Draw", amount: 1 }]), { verb: "RaiseStagingThreat", until: "endOfRound", live: "firstPlayerHand" }] },
  {
    id: "903607:shadow:1",
    cardCode: "903607",
    lines: ["903607:A:2"],
    timing: "shadow",
    instructions: [
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" },
      { verb: "AfterAttack", instructions: [{ verb: "DiscardHand", when: { kind: "x", min: 1 } }, { verb: "Draw", amount: 3, when: { kind: "x", min: 1 } }] },
    ],
  },

  // 903608 Gathering Forces. When Revealed: the top 2 cards of the Raven deck join the staging area (not revealed); with 5 or more cards in any player's hand the effect cannot be canceled. Shadow: the top Raven card is put into play engaged with the defending player.
  { id: "903608:whenRevealed:1", cardCode: "903608", lines: ["903608:A:1"], timing: "whenRevealed", uncancelable: { kind: "anyHand", min: 5 }, instructions: [{ verb: "AddFromPile", pile: "raven", to: "staging", count: 2 }] },
  { id: "903608:shadow:1", cardCode: "903608", lines: ["903608:A:2"], timing: "shadow", instructions: [{ verb: "AddFromPile", pile: "raven", to: "engaged", who: "actor" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
