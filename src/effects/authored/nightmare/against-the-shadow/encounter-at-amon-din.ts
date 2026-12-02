import type { Amount, Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// The Encounter at Amon Dîn Nightmare (deck 9024, data/printed/nightmare.json). Its cards spend the villager tokens of Rescued Villagers and the damage tokens of Dead Villagers the base records keep (families/pelargir/villagers.ts, docs/scenarios/against-the-shadow/encounter-at-amon-din.md): a card
// asks the first player to discard a villager token or take something worse, and the new locations and treacheries read and move the tokens. Villagers X is written as the base cards write it. The readings are in docs/scenarios/against-the-shadow/encounter-at-amon-din.md (Nightmare).
// Rules: ats.villagers, ats.villagers-example, ats.villager-tokens-discarded, ats.setup-encounter-at-amon-din, rr.forced, rr.travel, rr.search, rr.shadow-effects, rr.step-6-4-3, rr.attachment-cards, rr.surge (data/rules/entries.json).
const RESCUED = "06068";
const DEAD = "06069";
const FROM_RESCUED = { code: RESCUED } as const;
const RESCUED_TOKENS: Amount = { stat: "resources", ofNamed: "Rescued Villagers" };
const DEAD_TOKENS: Amount = { stat: "damage", ofNamed: "Dead Villagers" };
// A villager token can be discarded from Rescued Villagers (at least 1, or 2 for a card that asks for two).
const HAS_TOKENS = (amount: number): Condition => ({ kind: "less", left: amount - 1, right: RESCUED_TOKENS });
const CAN_SEARCH: Condition = { kind: "encounterHas", piles: "deckAndDiscard", cardType: "enemy" };
const PLACE_DEAD = (amount: number) => ({ verb: "PlaceDamageOn" as const, code: DEAD, amount });
const DISCARD_VILLAGER = (amount: number) => ({ verb: "DiscardVillagerTokens" as const, from: FROM_RESCUED, amount });
// "If this attack destroys an ally": the defender is an ally that is out of play now (the X marks that the attack destroyed a character).
const DEFENDER_DESTROYED_ALLY: Condition = { kind: "matches", card: "other", pick: { type: "ally", control: "any" }, inPlay: false };
const ANY_LOCATION: PickSpec = { type: "location", control: "any" };
const SHADOW_IS_DONE_BY_ENEMY: PickSpec = { type: "enemy", control: "any" };

// "Villagers X" (ats.villagers): X villager tokens on the card when it enters play, revealed or found by a search.
const VILLAGERS = (code: string, line: string, amount: number): Effect[] => [
  { id: `${code}:forced:1`, cardCode: code, lines: [line], timing: "forced", trigger: "encounterEnteredPlay", subject: "self", instructions: [{ verb: "PlaceResourceTokens", amount, on: "self" }] },
  { id: `${code}:forced:2`, cardCode: code, lines: [line], timing: "forced", trigger: "searchedIntoPlay", subject: "self", instructions: [{ verb: "PlaceResourceTokens", amount, on: "self" }] },
];

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 902401 The Encounter at Amon Dîn Nightmare (setup card). A:2: Ghulat takes no damage while the stage holds fewer than 15 progress tokens. A:3 (Setup): 1 villager token on Rescued Villagers. A:4: at the beginning of the quest phase the first player discards 1 villager token from Rescued
  // Villagers or reveals an encounter card (with no token to discard he reveals).
  {
    id: "902401:constant:1",
    cardCode: "902401",
    lines: ["902401:A:2"],
    timing: "constant",
    condition: { kind: "not", condition: { kind: "stageProgress", min: 15 } },
    instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, names: ["Ghulat"] } }],
  },
  { id: "902401:setup:1", cardCode: "902401", lines: ["902401:A:3"], timing: "setup", instructions: [{ verb: "PlaceResourceTokens", amount: 1, code: RESCUED }] },
  {
    id: "902401:forced:1",
    cardCode: "902401",
    lines: ["902401:A:4"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "phase", is: "Quest" },
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "discard", requires: HAS_TOKENS(1), instructions: [DISCARD_VILLAGER(1)] }, { id: "reveal", instructions: [{ verb: "RevealEncounter", who: "firstPlayer" }] }] }],
  },

  // 902402 Orc Raiders (the additional attack of its Shadow is a template). A:1: the first player discards 1 villager token from Rescued Villagers or Orc Raiders attacks him at once.
  {
    id: "902402:whenRevealed:1",
    cardCode: "902402",
    lines: ["902402:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "discard", requires: HAS_TOKENS(1), instructions: [DISCARD_VILLAGER(1)] }, { id: "attack", instructions: [{ verb: "AttackFirstPlayer" }] }] }],
  },

  // 902403 Pillaging Orc. A:1: the first player discards 1 villager token from Rescued Villagers or an additional encounter card is revealed. A:2 (Shadow): the attacker is dealt 1 shadow card for each villager token on the active location.
  {
    id: "902403:whenRevealed:1",
    cardCode: "902403",
    lines: ["902403:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "discard", requires: HAS_TOKENS(1), instructions: [DISCARD_VILLAGER(1)] }, { id: "reveal", instructions: [{ verb: "RevealEncounter", who: "firstPlayer" }] }] }],
  },
  { id: "902403:shadow:1", cardCode: "902403", lines: ["902403:A:2"], timing: "shadow", instructions: [{ verb: "DealShadowTo", target: "attacker", times: { stat: "resources", of: "activeLocation" } }] },

  // 902404 Besieged Homestead. A:1: Villagers 2. A:2: progress placed on a location in the staging area discards 1 villager token from that location. A:3 (Travel): the first player searches the encounter deck for an enemy, reveals it and puts it into play engaged with him; the deck is shuffled. The search is a Travel cost: with no enemy in the encounter deck the players cannot travel here (rr.travel).
  ...VILLAGERS("902404", "902404:A:1", 2),
  { id: "902404:forced:3", cardCode: "902404", lines: ["902404:A:2"], timing: "forced", trigger: "progressPlaced", subject: ANY_LOCATION, condition: { kind: "matches", card: "subject", pick: ANY_LOCATION, inStaging: true }, instructions: [{ verb: "DiscardVillagerTokens", from: "subject", amount: 1 }] },
  { id: "902404:travel:1", cardCode: "902404", lines: ["902404:A:3"], timing: "travel", instructions: [{ verb: "SearchReveal", type: "enemy", who: "actor", to: "engaged", deckOnly: true, cost: true }, { verb: "ShuffleEncounterDeck" }] },

  // 902405 Overrun Village. A:1: Villagers 2. A:2: in the staging area, 1 villager token leaves it after an enemy engages a player. A:3 (Travel): 1 damage token on Dead Villagers.
  ...VILLAGERS("902405", "902405:A:1", 2),
  { id: "902405:forced:3", cardCode: "902405", lines: ["902405:A:2"], timing: "forced", trigger: "engaged", subject: SHADOW_IS_DONE_BY_ENEMY, condition: { kind: "sourceIn", zone: "staging" }, instructions: [{ verb: "DiscardVillagerTokens", from: "self", amount: 1 }] },
  { id: "902405:travel:1", cardCode: "902405", lines: ["902405:A:3"], timing: "travel", instructions: [PLACE_DEAD(1)] },

  // 902406 Trapped Villagers. A:1: 3 damage tokens on Dead Villagers, and until the end of the round the Threat of the staging area grows by the damage tokens there. A:2 (Shadow): +2 Attack; an ally the attack destroys puts a damage token on Dead Villagers.
  { id: "902406:whenRevealed:1", cardCode: "902406", lines: ["902406:A:1"], timing: "whenRevealed", instructions: [PLACE_DEAD(3), { verb: "RaiseStagingThreat", live: "damageOnDeadVillagers", until: "endOfRound" }] },
  {
    id: "902406:shadow:1",
    cardCode: "902406",
    lines: ["902406:A:2"],
    timing: "shadow",
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: [{ ...PLACE_DEAD(1), when: { kind: "all", conditions: [{ kind: "x", min: 1 }, DEFENDER_DESTROYED_ALLY] } }] }],
  },

  // 902407 Run for your Lives!. A:1: 1 villager token is discarded from Rescued Villagers, then X damage is assigned among the characters in play, X the damage tokens on Dead Villagers (read after the discard puts one there). A:2 (Shadow): discard 1 villager token or the attack is undefended.
  { id: "902407:whenRevealed:1", cardCode: "902407", lines: ["902407:A:1"], timing: "whenRevealed", instructions: [DISCARD_VILLAGER(1), { verb: "ForEachPlayer", order: "firstFirst", limit: 1, instructions: [{ verb: "AssignDamage", amount: DEAD_TOKENS, pick: { type: "character", control: "any" } }] }] },
  {
    id: "902407:shadow:1",
    cardCode: "902407",
    lines: ["902407:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "discard", requires: HAS_TOKENS(1), instructions: [DISCARD_VILLAGER(1)] }, { id: "undefended", instructions: [{ verb: "ConsiderUndefended" }] }] }],
  },

  // 902408 Save Us!. A:1: each player discards 2 villager tokens from Rescued Villagers or searches the encounter deck and its discard pile for an enemy and reveals it (staged); a player who can do neither in full discards the tokens that remain (FAQ 1.44); the deck is shuffled. A:2 (Shadow): the attacker gets +1 Attack and another shadow card.
  {
    id: "902408:whenRevealed:1",
    cardCode: "902408",
    lines: ["902408:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "discard", requires: HAS_TOKENS(2), instructions: [DISCARD_VILLAGER(2)] }, { id: "search", requires: CAN_SEARCH, instructions: [{ verb: "SearchReveal", type: "enemy", who: "actor" }] }, { id: "remaining", requires: { kind: "all", conditions: [{ kind: "less", left: RESCUED_TOKENS, right: 2 }, { ...CAN_SEARCH, none: true }] }, instructions: [DISCARD_VILLAGER(2)] }] }] },
      { verb: "ShuffleEncounterDeck" },
    ],
  },
  { id: "902408:shadow:1", cardCode: "902408", lines: ["902408:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "DealShadowTo", target: "attacker" }] },

  // 902409 Those Now Sundered (Surge and Doomed 1 are its keywords). A:2: it attaches to Rescued Villagers and counts as a Condition attachment: at the end of the round 1 villager token is discarded from Rescued Villagers.
  { id: "902409:whenRevealed:1", cardCode: "902409", lines: ["902409:A:2"], timing: "whenRevealed", instructions: [{ verb: "Pick", pick: { type: "objective", control: "any", names: ["Rescued Villagers"] } }, { verb: "AttachSourceTo", card: "picked" }] },
  { id: "902409:forced:1", cardCode: "902409", lines: ["902409:A:2"], timing: "forced", trigger: "endOfRound", condition: { kind: "sourceIn", zone: "attached" }, instructions: [DISCARD_VILLAGER(1)] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
