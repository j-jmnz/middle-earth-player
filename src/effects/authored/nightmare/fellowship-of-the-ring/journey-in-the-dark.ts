import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// Journey in the Dark Nightmare (deck 9065, data/printed/nightmare.json). The setup card's A:1 (reminder) and its side B (the recipe) are inert. A:2 and A:3 are its constants: no hero leaves a discard pile (the table flag `heroesDiscardLocked`,
// rules/families/nightmare/pick.ts) and stage 3B cannot be defeated until The Balrog lies in the victory display. The new cards use the vocabulary of ../journey-in-the-dark.ts: Fiery Whip and Flaming Sword attach to The Balrog, set aside or in play
// (AttachSelfToNamed), and Archery 4 and Regenerate 4 are gained keywords (`archery`, `regenerate`). The readings are in docs/scenarios/fellowship-of-the-ring/journey-in-the-dark.md (Nightmare).
// Rules: rr.cannot, rr.in-play-and-out-of-play, rr.when, rr.shadow-effects, rr.damage, rr.cost, rr.attachment-cards, rr.modifiers, mec109.archery, dwd.regenerate, faq.lasting-effects (data/rules/entries.json).
const BALROG = "142044";
const GREAT_BRIDGE_STAGE = "142042";
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const QUESTING_CHARACTER: PickSpec = { type: "character", control: "you", committed: true };
const STAGING_LOCATIONS: PickSpec = { type: "location", control: "any", stagingOnly: true };
const CAN_PICK = (pick: PickSpec): Condition => ({ kind: "canPick", pick });
const BALROG_NOT_IN_VICTORY: Condition = { kind: "inVictory", code: BALROG, is: false };
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 906501 Journey in the Dark Nightmare (setup card, side A). A:2: no hero leaves a discard pile. A:3: stage 3B (142042) cannot be defeated while The Balrog is not in the victory display (it adds to The Great Bridge's own bar, 142042:B:2).
  { id: "906501:constant:1", cardCode: "906501", lines: ["906501:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "heroesDiscardLocked", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "906501:constant:2", cardCode: "906501", lines: ["906501:A:3"], timing: "constant", condition: { kind: "all", conditions: [{ kind: "stageIsCurrent", code: GREAT_BRIDGE_STAGE }, BALROG_NOT_IN_VICTORY] }, instructions: [{ verb: "Restrict", what: "advance" }] },

  // 906502 Slab-bearer (A:1 Cannot have attachments is read by the template). A:2: when it is destroyed the top card of the encounter deck is discarded, and an enemy found there is added to the staging area (not revealed).
  { id: "906502:forced:1", cardCode: "906502", lines: ["906502:A:2"], timing: "forced", trigger: "enemyDestroyed", subject: "self", instructions: [{ verb: "MoveEncounterCard", card: "deckTop", to: "discard" }, { verb: "MoveEncounterCard", card: "picked", to: "staging", when: { kind: "matches", card: "picked", pick: { type: "enemy", control: "any" } } }] },

  // 906503 Zirakzigil Archer (Peril and Archery 2 are keywords). A:2: the revealing player discards a random card from his hand and assigns damage equal to its printed cost among the characters he controls.
  { id: "906503:whenRevealed:1", cardCode: "906503", lines: ["906503:A:2"], timing: "whenRevealed", instructions: [{ verb: "DiscardRandomFromHand", remember: true }, { verb: "AssignDamage", amount: { stat: "cost", of: "picked", printed: true }, pick: MY_CHARACTER }] },

  // 906504 Glowing Fissure. A:1: its Threat is 1 more than the number of damaged characters in play, any player's. A:2: after a player commits characters to the quest (the staging step begins) he deals 1 damage to a character he controls.
  { id: "906504:constant:1", cardCode: "906504", lines: ["906504:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { count: { type: "character", control: "any", damaged: true }, plus: 1 }, until: "whileSourceInPlay", target: "self" }] },
  { id: "906504:forced:1", cardCode: "906504", lines: ["906504:A:2"], timing: "forced", trigger: "stagingStepBegins", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Pick", pick: MY_CHARACTER, when: CAN_PICK(QUESTING_CHARACTER) }, { verb: "DamageCard", amount: 1, target: "picked", when: CAN_PICK(QUESTING_CHARACTER) }] }] },

  // 906505 Darkened Mine. A:1: while it is in the staging area no progress goes on the locations there (itself included; the active location is not in the staging area). A:2 (Shadow): the defending player discards a random card from his hand.
  { id: "906505:constant:1", cardCode: "906505", lines: ["906505:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "noProgressPlaced", amount: 1, until: "whileSourceInPlay", holders: STAGING_LOCATIONS }] },
  { id: "906505:shadow:1", cardCode: "906505", lines: ["906505:A:2"], timing: "shadow", instructions: [{ verb: "DiscardRandomFromHand" }] },

  // 906506 Fiery Whip. A:1: attached to The Balrog, set aside or in play (with the Balrog in the victory display it has nothing to attach to and is discarded), a Weapon attachment: +1 Defense and Archery 4. A:2 (Shadow): the card attaches to The Balrog when it is the attacker.
  { id: "906506:whenRevealed:1", cardCode: "906506", lines: ["906506:A:1"], timing: "whenRevealed", instructions: [{ verb: "AttachSelfToNamed", name: "The Balrog", outOfPlay: true, discardIfNone: true, when: BALROG_NOT_IN_VICTORY }] },
  { id: "906506:constant:1", cardCode: "906506", lines: ["906506:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Weapon" }, { verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", target: "host" }, { verb: "ModifyStat", stat: "archery", amount: 4, until: "whileSourceInPlay", target: "host" }] },
  { id: "906506:shadow:1", cardCode: "906506", lines: ["906506:A:2"], timing: "shadow", instructions: [{ verb: "AttachShadowToAttacker", title: "The Balrog" }] },

  // 906507 Flaming Sword. A:1: as Fiery Whip, a Weapon attachment: +1 Attack and Regenerate 4 (the enemy heals 4 damage in the refresh phase, rules/families/encounter/regenerate.ts). A:2 (Shadow): as Fiery Whip's.
  { id: "906507:whenRevealed:1", cardCode: "906507", lines: ["906507:A:1"], timing: "whenRevealed", instructions: [{ verb: "AttachSelfToNamed", name: "The Balrog", outOfPlay: true, discardIfNone: true, when: BALROG_NOT_IN_VICTORY }] },
  { id: "906507:constant:1", cardCode: "906507", lines: ["906507:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Weapon" }, { verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", target: "host" }, { verb: "ModifyStat", stat: "regenerate", amount: 4, until: "whileSourceInPlay", target: "host" }] },
  { id: "906507:shadow:1", cardCode: "906507", lines: ["906507:A:2"], timing: "shadow", instructions: [{ verb: "AttachShadowToAttacker", title: "The Balrog" }] },

  // 906508 Very Weary. A:1: each player, the first player first, deals 1 damage to a questing character he controls; until the end of the phase each damaged character, now or later, gets -2 Willpower (faq.lasting-effects). A:2 (Shadow): 1 damage to the defending character.
  { id: "906508:whenRevealed:1", cardCode: "906508", lines: ["906508:A:1"], timing: "whenRevealed", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Pick", pick: QUESTING_CHARACTER, when: CAN_PICK(QUESTING_CHARACTER) }, { verb: "DamageCard", amount: 1, target: "picked", when: CAN_PICK(QUESTING_CHARACTER) }] }, { verb: "ModifyStat", stat: "willpower", amount: -2, until: "endOfPhase", target: "damagedCharacters" }] },
  { id: "906508:shadow:1", cardCode: "906508", lines: ["906508:A:2"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }] },

  // 906509 Cut Off (Peril is a keyword). A:2: the revealing player either deals 1 damage to each character he controls or no progress can be placed on the quest until the end of the round (with no character he must take the second). A:3 (Shadow): if the attack destroys a character, all progress comes off the quest.
  { id: "906509:whenRevealed:1", cardCode: "906509", lines: ["906509:A:2"], timing: "whenRevealed", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "damage", requires: CAN_PICK(MY_CHARACTER), instructions: [{ verb: "DamageEach", amount: 1, pick: MY_CHARACTER }] }, { id: "progress", instructions: [{ verb: "ModifyStat", stat: "noQuestProgress", amount: 1, until: "endOfRound", target: "table" }] }] }] },
  { id: "906509:shadow:1", cardCode: "906509", lines: ["906509:A:3"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "RemoveAllQuestProgress", when: { kind: "x", min: 1 } }] }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
