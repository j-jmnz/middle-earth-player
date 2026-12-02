import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// Breaking of the Fellowship Nightmare (deck 9066, data/printed/nightmare.json). The setup card's A:1 (reminder) and its side B (the recipe) are inert. The new cards use the vocabulary of ../breaking-of-the-fellowship.ts: "at this stage" is the staging area the card lies in (or the
// stage it is attached to) once stage 2B has separated the areas, every player before (`atStage`, `seats: "atStage"`, the target `areaStage`); a card moves to the first player's staging area (MoveToFirstStaging) or to the area to the left (MoveToLeftArea). The readings are in
// docs/scenarios/fellowship-of-the-ring/breaking-of-the-fellowship.md (Nightmare).
// Rules: mec109.multiple-staging-areas, mec109.saga-staging-rules, mec109.archery, mec109.toughness, rr.travel, rr.explored, rr.shadow-effects, rr.damage, rr.attachment-cards, rr.cannot, faq.lasting-effects (data/rules/entries.json).
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const MY_ALLY: PickSpec = { type: "ally", control: "you" };
const CAN_PICK = (pick: PickSpec): Condition => ({ kind: "canPick", pick });
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ENEMY_IN_AREA: PickSpec = { type: "enemy", control: "any", stagingOnly: true };
// "After X attacks and destroys a character": the destruction of the character by the attack names the attacking enemy as the other card.
const DESTROYS_A_CHARACTER = { trigger: "characterDestroyedByAttack", subject: { type: "character", control: "any" }, condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", isSource: true } } } as const satisfies Partial<Effect>;

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 906602 Isengard Archer (Toughness 1 and Archery 2 are keywords). A:2: after it enters a staging area (revealed or added, `addedToStaging`; moved back from an engagement or from another area, `returnedToStaging`, queued by the moves of rules/families/breaking/cards.ts heardArrival) each player at its stage deals 2 damage to a character he controls. A:3 (Shadow): the defending player deals 2 damage to an ally he controls.
  { id: "906602:forced:1", cardCode: "906602", lines: ["906602:A:2"], timing: "forced", trigger: "addedToStaging", subject: "self", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", seats: "atStage", instructions: [{ verb: "Pick", pick: MY_CHARACTER, when: CAN_PICK(MY_CHARACTER) }, { verb: "DamageCard", amount: 2, target: "picked", when: CAN_PICK(MY_CHARACTER) }] }] },
  { id: "906602:forced:2", cardCode: "906602", lines: ["906602:A:2"], timing: "forced", trigger: "returnedToStaging", subject: "self", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", seats: "atStage", instructions: [{ verb: "Pick", pick: MY_CHARACTER, when: CAN_PICK(MY_CHARACTER) }, { verb: "DamageCard", amount: 2, target: "picked", when: CAN_PICK(MY_CHARACTER) }] }] },
  { id: "906602:shadow:1", cardCode: "906602", lines: ["906602:A:3"], timing: "shadow", instructions: [{ verb: "Pick", pick: MY_ALLY, when: CAN_PICK(MY_ALLY) }, { verb: "DamageCard", amount: 2, target: "picked", when: CAN_PICK(MY_ALLY) }] },

  // 906603 Isengard Tracker (Toughness 2 and Archery 1 are keywords). A:2: after it attacks and destroys a character it moves to the first player's staging area. A:3 (Shadow): after this attack the attacking enemy moves there.
  { id: "906603:forced:1", cardCode: "906603", lines: ["906603:A:2"], timing: "forced", ...DESTROYS_A_CHARACTER, instructions: [{ verb: "MoveToFirstStaging" }] },
  { id: "906603:shadow:1", cardCode: "906603", lines: ["906603:A:3"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "MoveToFirstStaging" }] }] },

  // 906604 Langflood River. A:1: while it is in the staging area its stage takes at most 4 progress a round (the active location takes its share first). A:2: explored, it is added to the staging area to the left.
  { id: "906604:constant:1", cardCode: "906604", lines: ["906604:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "stageProgressCap", amount: 4, until: "whileSourceInPlay", target: "areaStage" }] },
  { id: "906604:constant:2", cardCode: "906604", lines: ["906604:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "remembersArea", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "906604:forced:1", cardCode: "906604", lines: ["906604:A:2"], timing: "forced", trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" }, instructions: [{ verb: "MoveToLeftArea" }] },

  // 906605 Western Emyn Muil. A:1: while it is in the staging area each Uruk-hai enemy at its stage gets Toughness 1. A:2 (Travel): the traveling player engages the enemy in the staging area with the highest Toughness (the players cannot travel here with none).
  { id: "906605:constant:1", cardCode: "906605", lines: ["906605:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "toughness", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, atStage: true, trait: "Uruk-hai" } }] },
  { id: "906605:travel:1", cardCode: "906605", lines: ["906605:A:2"], timing: "travel", instructions: [{ verb: "Pick", pick: { ...ENEMY_IN_AREA, highestToughness: true } }, { verb: "Engage", target: "picked" }] },

  // 906606 Arrows in the Night (Peril is a keyword). A:2: until the end of the round the archery total at the revealing player's stage is 6 higher; the revealing player ("you") may discard X cards from his hand to lower it by X. A:3 (Shadow): the defending player discards a random card from his hand.
  {
    id: "906606:whenRevealed:1",
    cardCode: "906606",
    lines: ["906606:A:2"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ModifyStat", stat: "archeryBonus", amount: 6, until: "endOfRound", target: "actorSeat" },
      { verb: "ChooseX", min: 0, max: [{ count: { type: "card", control: "you", from: "hand" } }] },
      { verb: "DiscardFromHand", amount: { x: true } },
      { verb: "ModifyStat", stat: "archeryBonus", amount: { x: true }, subtract: true, until: "endOfRound", target: "actorSeat" },
    ],
  },
  { id: "906606:shadow:1", cardCode: "906606", lines: ["906606:A:3"], timing: "shadow", instructions: [{ verb: "DiscardRandomFromHand" }] },

  // 906607 Hunting the Ring (Surge is a keyword). A:2: attached to the current quest, a Condition. At the end of the round each player at its stage raises his threat by 1 for each enemy in that staging area; then it is discarded and each enemy there moves to the first player's staging area.
  { id: "906607:whenRevealed:1", cardCode: "906607", lines: ["906607:A:2"], timing: "whenRevealed", instructions: [{ verb: "AttachToQuest" }] },
  { id: "906607:constant:1", cardCode: "906607", lines: ["906607:A:2"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  {
    id: "906607:forced:1",
    cardCode: "906607",
    lines: ["906607:A:2"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [
      { verb: "ForEachPlayer", order: "firstFirst", seats: "atStage", instructions: [{ verb: "RaiseThreat", amount: { count: ENEMY_IN_AREA }, who: "actor" }] },
      // The discard comes first, as printed: the one player the loop runs for (limit 1) is fixed before it, and the pick reads his staging area.
      { verb: "ForEachPlayer", order: "firstFirst", seats: "atStage", limit: 1, instructions: [{ verb: "Discard", target: { kind: "self" } }, { verb: "Each", pick: ENEMY_IN_AREA, instructions: [{ verb: "MoveToFirstStaging", target: "picked" }] }] },
    ],
  },

  // 906608 Discord and Distrust (Doomed 2 is a keyword). A:2: until the end of the round no player can trigger an Action or Response effect. A:3 (Shadow): until the end of the round the defending character cannot ready.
  { id: "906608:whenRevealed:1", cardCode: "906608", lines: ["906608:A:2"], timing: "whenRevealed", instructions: [{ verb: "ModifyStat", stat: "cannotTriggerEffects", amount: 1, until: "endOfRound", holders: { type: "player", control: "any" } }] },
  { id: "906608:shadow:1", cardCode: "906608", lines: ["906608:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "endOfRound", target: "defender" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
