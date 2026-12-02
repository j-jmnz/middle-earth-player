import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

import { withCopies } from "../../reprint.ts";

// The Wastes of Eriador Nightmare (deck 9040, data/printed/nightmare.json). The deck's encounter cards read the Time objective (Daybreak and Nightfall: "it is Night" is the Nightfall side up, mec108.day-and-night); the setup card's lines are inert (the build applies its recipe).
// Rules: mec108.day-and-night, mec108.side-quests-in-play, rr.search, rr.forced, rr.travel, rr.damage, rr.attachment-cards, rr.response, rr.victory, rr.destroy, rr.first-player, rr.defending-player, rr.then, rr.optional-engagement, faq.lasting-effects (data/rules/entries.json);
// the readings are in docs/scenarios/angmar-awakened/the-wastes-of-eriador.md (Nightmare).
const NIGHT: Condition = { kind: "timeOfDay", is: "night" };
const NOT_NIGHT: Condition = { kind: "not", condition: NIGHT };
const WARG_IN_PLAY: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Warg" };
const WARG_IN_STAGING: PickSpec = { type: "enemy", control: "any", stagingOnly: true, trait: "Warg", nonUnique: true };
const OWN_ATTACHMENT: PickSpec = { type: "attachment", control: "you" };
const EXHAUSTED_OWN: PickSpec = { type: "character", control: "you", state: "exhausted" };
const NIGHT_AND_ATTACHMENT: Condition = { kind: "all", conditions: [NIGHT, { kind: "canPick", pick: OWN_ATTACHMENT }] };
const DEAL_ANOTHER = (when?: Condition): Instruction => ({ verb: "DealShadowTo", target: "attacker", ...(when ? { when } : {}) });

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies([
  // 904002 Pack Hunters: -30 engagement cost while it is Night. Forced after it engages you: the player looks among the top 5 cards of the encounter deck (10 at Night) for a Warg enemy and puts it into play engaged with him (not revealed: no When Revealed); the deck is shuffled
  // whether or not a Warg was found.
  { id: "904002:constant:1", cardCode: "904002", lines: ["904002:A:1"], timing: "constant", condition: NIGHT, instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: -30, until: "whileSourceInPlay" }] },
  {
    id: "904002:forced:1",
    cardCode: "904002",
    lines: ["904002:A:2"],
    timing: "forced",
    trigger: "engaged",
    subject: "self",
    instructions: [
      { verb: "PickEncounter", from: "deck", top: 5, type: "enemy", trait: "Warg", when: NOT_NIGHT },
      { verb: "PickEncounter", from: "deck", top: 10, type: "enemy", trait: "Warg", when: NIGHT },
      { verb: "MoveEncounterCard", to: "engaged" },
      { verb: "ShuffleEncounterDeck" },
    ],
  },

  // 904003 Shrouded Wilderness: no progress is placed on it while it is Night (travel to it stays allowed). Travel: the Time objective flips to Nightfall (nothing changes when it shows it). Shadow: +1 Attack, then at Night another shadow card is dealt to the attacker.
  { id: "904003:constant:1", cardCode: "904003", lines: ["904003:A:1"], timing: "constant", condition: NIGHT, instructions: [{ verb: "ModifyStat", stat: "noProgressPlaced", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "904003:travel:1", cardCode: "904003", lines: ["904003:A:2"], timing: "travel", instructions: [{ verb: "FlipTimeObjective", to: "night" }] },
  { id: "904003:shadow:1", cardCode: "904003", lines: ["904003:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, DEAL_ANOTHER(NIGHT)] },

  // 904004 Snowy Badlands: while it is in the staging area no enemy in the staging area can take damage. Travel cost: each player deals 1 damage (2 at Night) to an exhausted character he controls; a player with none cannot pay, so the players cannot travel here
  // (families/nightmare/travel.ts).
  { id: "904004:constant:1", cardCode: "904004", lines: ["904004:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "staging" }, instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", stagingOnly: true } }] },
  {
    id: "904004:travel:1",
    cardCode: "904004",
    lines: ["904004:A:2"],
    timing: "travel",
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Pick", pick: EXHAUSTED_OWN }, { verb: "DamageCard", amount: 1, target: "picked", when: NOT_NIGHT }, { verb: "DamageCard", amount: 2, target: "picked", when: NIGHT }] }],
  },

  // 904005 Cunning Wolves: attaches to the current quest (a side quest that is current, else the main quest) as a Condition attachment: +3 quest points to the quest, and no Warg enemy can be optionally engaged while it is attached. Shadow: at Night 2 more shadow cards.
  { id: "904005:whenRevealed:1", cardCode: "904005", lines: ["904005:A:1"], timing: "whenRevealed", instructions: [{ verb: "AttachToQuest" }] },
  { id: "904005:constant:1", cardCode: "904005", lines: ["904005:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  { id: "904005:constant:2", cardCode: "904005", lines: ["904005:A:1"], timing: "constant", condition: { kind: "not", condition: { kind: "sourceIn", zone: "staging" } }, instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: 3, until: "whileSourceInPlay", target: "host" }] },
  { id: "904005:constant:3", cardCode: "904005", lines: ["904005:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "attached" }, instructions: [{ verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay", holders: WARG_IN_PLAY }] },
  { id: "904005:shadow:1", cardCode: "904005", lines: ["904005:A:2"], timing: "shadow", instructions: [DEAL_ANOTHER(NIGHT), DEAL_ANOTHER(NIGHT)] },

  // 904006 Torrent of Hail: 1 damage to each character committed to the quest; at Night the first player discards an attachment from each character that took damage. Shadow: the defending player discards 1 attachment he controls (2 at Night).
  { id: "904006:whenRevealed:1", cardCode: "904006", lines: ["904006:A:1"], timing: "whenRevealed", instructions: [{ verb: "DamageExhaustedDiscardAttachment", amount: 1, pick: { type: "character", control: "any", committed: true }, discardWhen: NIGHT }] },
  {
    id: "904006:shadow:1",
    cardCode: "904006",
    lines: ["904006:A:2"],
    timing: "shadow",
    instructions: [
      { verb: "Pick", pick: OWN_ATTACHMENT },
      { verb: "Discard", target: { kind: "picked" } },
      { verb: "Pick", pick: OWN_ATTACHMENT, when: NIGHT_AND_ATTACHMENT },
      { verb: "Discard", target: { kind: "picked" }, when: NIGHT_AND_ATTACHMENT },
    ],
  },

  // 904007 Make a Stand (encounter side quest). When Revealed: at Day the Time objective flips to Nightfall; the objective cannot flip to Daybreak while it is in play (a flag on the table its When Revealed sets, read by FlipTimeObjective). Response: after an enemy is destroyed (any player's) it gets
  // 1 resource token, then it goes to the victory display with 2 tokens per player or with no enemy in play.
  {
    id: "904007:whenRevealed:1",
    cardCode: "904007",
    lines: ["904007:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "FlipTimeObjective", to: "night", when: { kind: "timeOfDay", is: "day" } }, { verb: "ModifyStat", stat: "cannotFlipToDaybreak", amount: 1, until: "whileSourceInPlay", target: "table" }],
  },
  {
    id: "904007:response:1",
    cardCode: "904007",
    lines: ["904007:A:2"],
    timing: "response",
    trigger: "enemyDestroyed",
    subject: { type: "enemy", control: "any" },
    anyPlayer: true,
    instructions: [
      { verb: "PlaceResourceTokens", amount: 1, on: "self" },
      { verb: "AddToVictory", target: "self", when: { kind: "any", conditions: [{ kind: "tokens", code: "904007", min: 2, perPlayer: true }, { kind: "count", pick: { type: "enemy", control: "any", staging: true }, max: 0 }] } },
    ],
  },

  // 904008 Forced Off Track (encounter side quest, Surge). Forced: at the end of the round X progress comes off the main quest, X the Warg enemies in play (the staging area and engaged). Response: when this quest is defeated a non-unique Warg enemy in the staging area is discarded.
  { id: "904008:forced:1", cardCode: "904008", lines: ["904008:A:2"], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "RemoveProgressFromQuest", amount: { count: WARG_IN_PLAY } }] },
  {
    id: "904008:response:1",
    cardCode: "904008",
    lines: ["904008:A:3"],
    timing: "response",
    trigger: "questDefeated",
    subject: "self",
    condition: { kind: "canPick", pick: WARG_IN_STAGING },
    instructions: [{ verb: "Pick", pick: WARG_IN_STAGING }, { verb: "Discard", target: { kind: "picked" } }],
  },
]);

export const AUTHORED_REPLACES: readonly string[] = [];
