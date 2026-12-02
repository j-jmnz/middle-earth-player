import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// Across the Ettenmoors Nightmare (deck 9042, data/printed/nightmare.json). The setup card guards each safe location a stage 2A or 3A discards for with the side quest it revealed; the quest card sets aside every side quest and every safe location and deals the first enemies from the
// discard; the encounter cards add costs to traveling to a safe location (a constant marker the travel code reads, families/nightmare/safe-steps.ts), bar the draw and the gain of resources, and take the lowest-threat hero out of play. The vocabulary of the standard box is in
// src/effects/authored/angmar-awakened/across-the-ettenmoors.ts and src/catalog/families/angmar.ts.
// Rules: mec108.safe, mec108.objective-locations, mec108.side-quests-in-play, mec108.objective-allies, rr.guarded, rr.travel, rr.search, rr.cannot, rr.effects, rr.damage, rr.exhausted, rr.destroy, rr.first-player, rr.then, faq.enemy-attacks-outside-combat, faq.side-quest-current-quest-text (data/rules/entries.json);
// the readings are in docs/scenarios/angmar-awakened/across-the-ettenmoors.md (Nightmare).
const SAFE_LOCATIONS = ["10068", "10069", "10070", "10071"];
const SIDE_QUESTS = ["10081", "10082", "10083", "10173", "904210", "904211"];
// The side quests the deck holds that the standard setup does not set aside: the campaign's Fend Off Despair and the Nightmare deck's own (every side quest is set aside, 904202:A:1).
const SET_ASIDE_FROM_DECK = ["10173", "904210", "904211"];

const PHASE_QUEST: Condition = { kind: "phase", is: "Quest" };
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ENCOUNTER_SIDE_QUEST: PickSpec = { type: "card", control: "any", cardType: "encounter-side-quest" };
const MY_DAMAGED_CHARACTER: PickSpec = { type: "character", control: "you", damaged: true };
const ANY_DAMAGED_CHARACTER: PickSpec = { type: "character", control: "any", damaged: true };
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const ATTACKER_PLUS = (amount: Extract<Instruction, { verb: "ModifyStat" }>["amount"], when?: Condition): Instruction => ({ verb: "ModifyStat", stat: "attack", amount, until: "endOfAttack", target: "attacker", ...(when ? { when } : {}) });
const SIDE_QUEST_FREE_OF_THIS: PickSpec = { type: "card", control: "any", sideQuest: true, stagingOnly: true, who: "firstPlayer", hasAttachment: { names: ["Barren and Desolate"], none: true } };
const STAGES_WITH_SAFE_GUARD: Condition = { kind: "matches", card: "subject", pick: { type: "card", control: "any", names: ["A Miserable Journey", "Journey's End"] } };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 904201 setup card. A:2: after the When Revealed of stage 2A or 3A has revealed its side quest, cards are discarded from the top of the encounter deck until a location with the Safe keyword is; it is guarded by that side quest, both in the staging area (a stage that revealed none
  // leaves the safe location in the staging area unguarded). It resolves once the stage's own When Revealed has (the trigger `afterStageRevealed`).
  { id: "904201:forced:1", cardCode: "904201", lines: ["904201:A:2"], timing: "forced", trigger: "afterStageRevealed", condition: STAGES_WITH_SAFE_GUARD, instructions: [{ verb: "DiscardUntilSafeGuard" }] },

  // 904202 Into the Ettenmoors (stage 1). Setup: every side quest and every safe location is set aside (the box's piles do it for the standard ones, the campaign's Fend Off Despair is taken from the deck); a random side quest and a random safe location join the staging area, the side
  // quest guarding the location; the others are shuffled into the encounter deck; cards are discarded from the top until as many enemies as players are discarded, and they join the staging area (not revealed); the first player takes control of Amarthiúl.
  // 1B: at the beginning of the quest phase with no encounter side quest in play, cards are discarded until a side quest is, which is revealed and added to the staging area. Nothing else: the standard stage's second Forced effect is not printed here.
  {
    id: "904202:setup:1",
    cardCode: "904202",
    lines: ["904202:A:1"],
    timing: "setup",
    instructions: [
      ...SET_ASIDE_FROM_DECK.map((code): Instruction => ({ verb: "SetAsideFromDeck", code })),
      { verb: "StageRandomGuardedPair" },
      ...[...SIDE_QUESTS, ...SAFE_LOCATIONS].map((code): Instruction => ({ verb: "ShuffleSetAsideIntoEncounterDeck", code })),
      { verb: "ShuffleEncounterDeck" },
      { verb: "DiscardUntilEnemies", perPlayer: 1, to: "staging" },
      { verb: "PutSetAsideInPlay", name: "Amarthiúl", to: "firstPlayer" },
    ],
  },
  { id: "904202:forced:1", cardCode: "904202", lines: ["904202:B:1"], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "all", conditions: [PHASE_QUEST, { kind: "count", pick: ENCOUNTER_SIDE_QUEST, max: 0 }] }, instructions: [{ verb: "DiscardUntil", type: "encounter-side-quest" }, { verb: "RevealCard" }] },

  // 904203 Hoarwell River Serpent. A:1: a Travel cost to a safe location, one player (the first player chooses) engages it from the staging area; engaged already, it has been paid. A:2: after it engages you, 1 damage to each damaged character you control.
  { id: "904203:constant:1", cardCode: "904203", lines: ["904203:A:1"], timing: "constant", instructions: [{ verb: "SafeTravelCost", cost: "engage" }] },
  { id: "904203:forced:1", cardCode: "904203", lines: ["904203:A:2"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "DamageEach", amount: 1, pick: MY_DAMAGED_CHARACTER }] },

  // 904204 Scavenging Stone-troll. A:1: while it has no damage the players cannot travel to a safe location. A:2: while it is in the staging area the cards in each player's discard pile cannot leave it.
  {
    id: "904204:constant:1",
    cardCode: "904204",
    lines: ["904204:A:1"],
    timing: "constant",
    condition: { kind: "not", condition: { kind: "matches", card: "self", pick: { type: "enemy", control: "any", minDamage: 1 } } },
    instructions: [{ verb: "Restrict", what: "travel", safeOnly: true }],
  },
  { id: "904204:constant:2", cardCode: "904204", lines: ["904204:A:2"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "allDiscardsLocked", amount: 1, until: "whileSourceInPlay", target: "table" }] },

  // 904205 Giant Beetle. A:1: while it is engaged with a player, it adds to the Travel cost to a safe location an immediate attack of its own against that player. A:2: a damaged character cannot be declared as an attacker or a defender against it.
  { id: "904205:constant:1", cardCode: "904205", lines: ["904205:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "engaged" }, instructions: [{ verb: "SafeTravelCost", cost: "attack" }] },
  { id: "904205:constant:2", cardCode: "904205", lines: ["904205:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "damagedCannotFace", amount: 1, until: "whileSourceInPlay" }] },

  // 904206 Rocky Foothills. A:1: with no active location the players must travel to it, if they can. A:2: +2 quest points for each quest card in play. Shadow: +1 Attack for each damage on the defending character.
  { id: "904206:constant:1", cardCode: "904206", lines: ["904206:A:1"], timing: "constant", instructions: [{ verb: "Restrict", what: "travelOnly" }] },
  { id: "904206:constant:2", cardCode: "904206", lines: ["904206:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { questCards: true, times: 2 }, until: "whileSourceInPlay", target: "self" }] },
  { id: "904206:shadow:1", cardCode: "904206", lines: ["904206:A:3"], timing: "shadow", instructions: [ATTACKER_PLUS({ stat: "damage", of: "defender" })] },

  // 904207 Vast Troll-fells. A:1: a Travel cost to a safe location, each player spends 1 resource (the total of every copy in play). A:2: no hero gains resources by a card effect (the resource phase still gives them). Shadow: +4 Attack when no progress was placed on a side quest this round.
  { id: "904207:constant:1", cardCode: "904207", lines: ["904207:A:1"], timing: "constant", instructions: [{ verb: "SafeTravelCost", cost: "spend", amount: 1 }] },
  { id: "904207:constant:2", cardCode: "904207", lines: ["904207:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noCardResources", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "904207:shadow:1", cardCode: "904207", lines: ["904207:A:3"], timing: "shadow", instructions: [ATTACKER_PLUS(4, { kind: "flag", stat: "sideQuestProgressPlaced", holder: "table", is: false })] },

  // 904208 Crashing Thunder. When Revealed: each player assigns as many damage as there are quest cards in play among the characters they control; then each damaged character in play (any player's, earlier damage too) is exhausted. Shadow: each Weather card of the encounter discard pile is shuffled into the deck.
  {
    id: "904208:whenRevealed:1",
    cardCode: "904208",
    lines: ["904208:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "AssignDamage", amount: { questCards: true }, pick: { type: "character", control: "you" }, who: "eachSeat" }, { verb: "Each", pick: ANY_DAMAGED_CHARACTER, instructions: [{ verb: "Exhaust", target: { kind: "picked" } }] }],
  },
  { id: "904208:shadow:1", cardCode: "904208", lines: ["904208:A:2"], timing: "shadow", instructions: [{ verb: "ShuffleEncounterDiscard", trait: "Weather" }] },

  // 904209 Barren and Desolate (Surge). When Revealed: it attaches, as a Condition, to a side quest in the staging area the first player chooses that holds no copy (with none it has no effect); while the quest it is attached to is the current quest each character gets -1 Willpower.
  { id: "904209:whenRevealed:1", cardCode: "904209", lines: ["904209:A:2"], timing: "whenRevealed", instructions: [{ verb: "Pick", pick: SIDE_QUEST_FREE_OF_THIS }, { verb: "AttachSelfToPicked" }] },
  { id: "904209:constant:1", cardCode: "904209", lines: ["904209:A:2"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  { id: "904209:constant:2", cardCode: "904209", lines: ["904209:A:2"], timing: "constant", condition: { kind: "currentQuest", is: "host" }, instructions: [{ verb: "ModifyStat", stat: "willpower", amount: -1, until: "whileSourceInPlay", holders: { type: "character", control: "any" } }] },

  // 904210 Isolated (encounter side quest, Surge). A:2: no player draws a card by a card effect while it is in play (the resource phase's draw and the opening hand are not card effects). A:3: when it is defeated each player draws 1 card: the effect resolves while the quest is still in play (`questDefeating`, rr.when), so A:2 still bars the draw.
  { id: "904210:constant:1", cardCode: "904210", lines: ["904210:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noCardDraw", amount: 1, until: "whileSourceInPlay", holders: { type: "player", control: "any" } }] },
  { id: "904210:forced:1", cardCode: "904210", lines: ["904210:A:3"], timing: "forced", trigger: "questDefeating", subject: "self", instructions: [EACH_PLAYER([{ verb: "Draw", amount: 1 }])] },

  // 904211 Rescue from the Trolls (encounter side quest). When Revealed: each player puts the hero they control with the lowest threat cost (as it stands, not the printed one) facedown under it (they choose among ties). Response: after a Troll enemy is destroyed (any zone) 3 progress is placed on it directly.
  // Forced: when it is defeated each player takes control of their heroes under it (a card leaving play any other way rescues them as well).
  { id: "904211:whenRevealed:1", cardCode: "904211", lines: ["904211:A:1"], timing: "whenRevealed", instructions: [EACH_PLAYER([{ verb: "CaptureLowestThreatHero" }])] },
  { id: "904211:response:1", cardCode: "904211", lines: ["904211:A:2"], timing: "response", trigger: "enemyDestroyed", subject: { type: "enemy", control: "any", trait: "Troll" }, anyPlayer: true, instructions: [{ verb: "PlaceProgressOn", amount: 3, target: "self" }] },
  { id: "904211:forced:1", cardCode: "904211", lines: ["904211:A:3"], timing: "forced", trigger: "questDefeated", subject: "self", instructions: [{ verb: "RescueUnder" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
