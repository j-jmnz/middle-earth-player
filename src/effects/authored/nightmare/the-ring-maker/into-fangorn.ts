import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";
import { hinder } from "../../the-ring-maker/into-fangorn.ts";
import { timeOption } from "../../the-ring-maker/time-option.ts";

// Into Fangorn Nightmare (deck 9030, data/printed/nightmare.json). Each player starts with a Huorn engaged, the first two stages cannot be defeated before Edge of Fangorn is explored, the Huorns now punish attachments, heroes and the staging area's Threat, Tangled Forest turns every
// removal of progress into damage, and Fangorn's Anger and Mugash's Guard-like effects read where Mugash lies. Hinder is the base scenario's pattern (src/effects/authored/the-ring-maker/into-fangorn.ts); the new flags and the rest of the box's vocabulary are in src/catalog/families/ring-maker.ts.
// Rules: rr.printed, rr.forced, rr.setup, rr.search, rr.cannot, rr.then, rr.first-player, rr.the-word-choose, rr.travel, rr.engaged, rr.attachment-cards, rr.victory, rr.quest-advancement, rr.doomed-x, rr.surge, rr.step-6-4-3, rm.hinder, rm.does-not-stack, rm.time-x,
// rm.immune-to-player-card-effects, faq.progress-without-advancing, faq.enemy-attacks-outside-combat, faq.lasting-effects, faq.immune-expanded, faq.search-effects (data/rules/entries.json); the readings are in docs/scenarios/the-ring-maker/into-fangorn.md (Into Fangorn Nightmare).
const EDGE_OF_FANGORN = "07032";
const STAGE_1 = "07065";
const STAGE_2 = "07066";
const MUGASH_NAME = "Mugash";
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
// The player a Huorn is engaged with: its Forced effects of the resource phase are about him ("the engaged player").
const ENGAGED_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", seats: "engaged", instructions });
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ENGAGED: Condition = { kind: "sourceIn", zone: "engaged" };
const RESOURCE_PHASE: Condition = { kind: "phase", is: "Resource" };
const READY_HERO: PickSpec = { type: "hero", control: "you", state: "ready" };
const HUORN_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Huorn" };
// "A hero with Mugash attached": Mugash, the objective, lying on a hero.
const HERO_WITH_MUGASH: PickSpec = { type: "hero", control: "any", hasAttachment: { names: [MUGASH_NAME] } };
const MUGASH_ATTACHED = { kind: "canPick", pick: HERO_WITH_MUGASH } as const satisfies Condition;
const NO_MUGASH = { kind: "not", condition: MUGASH_ATTACHED } as const satisfies Condition;
// "Discard 1 attachment he controls": a player attachment in play under his control, not an objective (Mugash) and not an encounter card attached to his hero, which no player controls.
const ATTACHMENT: PickSpec = { type: "attachment", control: "you", nonObjective: true };
// "Deal 1 damage to defending character" and "The attacking enemy cannot take damage until the end of the round".
const SHADOW_DAMAGE: Instruction = { verb: "DamageCard", amount: 1, target: "defender" };
const ATTACKER_CANNOT_TAKE_DAMAGE: Instruction = { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfRound", target: "attacker" };
// A Forced effect of the resource phase of an engaged Huorn (as 07033:A:2).
const resourcePhase = (code: string, line: string, instructions: Instruction[]): Effect => ({ id: `${code}:forced:2`, cardCode: code, lines: [line], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "all", conditions: [RESOURCE_PHASE, ENGAGED] }, instructions });
const SHUFFLED: Instruction = { verb: "ShuffleEncounterDeck" };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 903001 Into Fangorn Nightmare (setup card). Setup (a frame of the setup card's Setup that resolves after stage 1A's own Setup and its reveals): each player searches the encounter deck, not the discard pile, for a Huorn enemy and puts it into play engaged with him, unrevealed (he may find none); the deck is shuffled. The players cannot
  // defeat stage 1B or 2B while Edge of Fangorn is outside the victory display: progress still lands on the stage, and it advances when Edge enters the victory display with enough progress there. The Time jump (07065:B:2, 07066:B:2) is no defeat.
  { id: "903001:setup:1", cardCode: "903001", lines: ["903001:A:2"], timing: "setup", instructions: [EACH_PLAYER([{ verb: "SearchMove", type: "enemy", trait: "Huorn", to: "engaged", deckOnly: true }]), SHUFFLED] },
  // One record for each stage that holds the bar: "stage 1B or 2B" (07065, 07066).
  ...[STAGE_1, STAGE_2].map(
    (stage, index): Effect => ({
      id: `903001:constant:${index + 1}`,
      cardCode: "903001",
      lines: ["903001:A:3"],
      timing: "constant",
      condition: { kind: "all", conditions: [{ kind: "stageIsCurrent", code: stage }, { kind: "inVictory", code: EDGE_OF_FANGORN, is: false }] },
      instructions: [{ verb: "Restrict", what: "advance" }],
    }),
  ),

  // 903002 Huorn of Fangorn. Hinder, Cannot have attachments. Forced: at the beginning of each resource phase the engaged player discards 1 attachment he controls (his choice; none: nothing). Shadow: 1 damage to the defending character.
  ...hinder("903002"),
  resourcePhase("903002", "903002:A:2", [ENGAGED_PLAYER([{ verb: "Pick", pick: ATTACHMENT }, { verb: "DiscardPicked" }])]),
  { id: "903002:shadow:1", cardCode: "903002", lines: ["903002:A:3"], timing: "shadow", instructions: [SHADOW_DAMAGE] },

  // 903003 Blocking Huorn. Hinder, Cannot have attachments. While it is engaged it adds its Threat to the staging area's total. Shadow: it is put into play engaged with the defending player (it makes no attack in that combat phase: Hinder).
  ...hinder("903003"),
  { id: "903003:constant:3", cardCode: "903003", lines: ["903003:A:2"], timing: "constant", condition: ENGAGED, instructions: [{ verb: "ModifyStat", stat: "engagedThreat", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "903003:shadow:1", cardCode: "903003", lines: ["903003:A:3"], timing: "shadow", instructions: [{ verb: "EngageShadowCard" }] },

  // 903004 Wicked Huorn. Hinder, Cannot have attachments. Forced: at the beginning of each resource phase the engaged player exhausts a hero he controls (a ready one of his choice; none: nothing). Shadow: the attacker cannot take damage until the end of the round.
  ...hinder("903004"),
  resourcePhase("903004", "903004:A:2", [ENGAGED_PLAYER([{ verb: "Pick", pick: READY_HERO }, { verb: "Exhaust", target: { kind: "picked" } }])]),
  { id: "903004:shadow:1", cardCode: "903004", lines: ["903004:A:3"], timing: "shadow", instructions: [ATTACKER_CANNOT_TAKE_DAMAGE] },

  // 903005 Tangled Forest. In the staging area the oldest copy holds a flag (the clause does not stack) and its Forced effect, after progress is removed from the current quest, has the first player assign X damage among the characters in play, X the progress removed, as one instance.
  { id: "903005:constant:1", cardCode: "903005", lines: ["903005:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "removedProgressDamage", amount: 1, until: "whileSourceInPlay", target: "self", doesNotStack: true }] },
  {
    id: "903005:forced:1",
    cardCode: "903005",
    lines: ["903005:A:1"],
    timing: "forced",
    trigger: "questProgressRemoved",
    condition: { kind: "flag", stat: "removedProgressDamage", holder: "self" },
    instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "AssignDamage", amount: { x: true }, pick: { type: "character", control: "any" } }],
  },

  // 903006 Entwood. In the staging area each Huorn enemy there is immune to player card effects. Travel: the first player engages the Huorn enemy in the staging area with the highest engagement cost (a tie: he picks); with none the Travel cost cannot be paid.
  { id: "903006:constant:1", cardCode: "903006", lines: ["903006:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", stagingOnly: true, trait: "Huorn" } }] },
  { id: "903006:travel:1", cardCode: "903006", lines: ["903006:A:2"], timing: "travel", instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "PickHighestEngagement", trait: "Huorn" }, { verb: "Engage", target: "picked" }] },

  // 903007 Dark Corner of Fangorn. In the staging area each Huorn enemy in play, staged or engaged, loses Hinder. Forced: after it becomes the active location each Huorn engaged with a player makes an immediate attack against him (outside the combat phase, dealt a shadow card).
  { id: "903007:constant:1", cardCode: "903007", lines: ["903007:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "losesHinder", amount: 1, until: "whileSourceInPlay", holders: HUORN_ENEMY }] },
  { id: "903007:forced:1", cardCode: "903007", lines: ["903007:A:2"], timing: "forced", trigger: "becameActive", subject: "self", instructions: [{ verb: "ImmediateAttackEach", trait: "Huorn", notStaging: true }] },

  // 903008 Stifling Woods. When Revealed: the first player chooses: remove 6 progress from the current quest (offered with progress there; it removes as many as it holds), or remove 1 time counter from it (offered with one there). Shadow: +1 Attack; if the attack destroys a character, all progress comes off the current quest.
  {
    id: "903008:whenRevealed:1",
    cardCode: "903008",
    lines: ["903008:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "progress", requires: { kind: "currentQuestProgress", is: "some" }, instructions: [{ verb: "RemoveProgressFromQuest", amount: 6, current: true }] }, timeOption()] }],
  },
  {
    id: "903008:shadow:1",
    cardCode: "903008",
    lines: ["903008:A:2"],
    timing: "shadow",
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: [{ verb: "RemoveAllQuestProgress", when: { kind: "x", min: 1 } }] }],
  },

  // 903009 Fangorn's Anger. When Revealed: with Mugash attached to a hero that hero takes 2 damage; with Mugash anywhere else the card gains surge and Doomed 2. Shadow: after the attack, with Mugash attached to a hero, the attacking enemy engages the player who controls that hero (and makes no further attack).
  {
    id: "903009:whenRevealed:1",
    cardCode: "903009",
    lines: ["903009:A:1"],
    timing: "whenRevealed",
    instructions: [
      // Either/or, read once before the damage lands: the surge and Doomed come first (they apply only with Mugash off every hero) so the damage cannot change which one is read.
      { verb: "GainSurge", when: NO_MUGASH },
      { verb: "Doomed", amount: 2, when: NO_MUGASH },
      { verb: "Pick", pick: HERO_WITH_MUGASH, when: MUGASH_ATTACHED },
      { verb: "DamageCard", amount: 2, target: "picked", when: MUGASH_ATTACHED },
    ],
  },
  { id: "903009:shadow:1", cardCode: "903009", lines: ["903009:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "EngageSeatWith", pick: HERO_WITH_MUGASH, controls: true, when: MUGASH_ATTACHED }] }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
