import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";
import { timeOption } from "../../the-ring-maker/time-option.ts";

// To Catch an Orc Nightmare (deck 9029, data/printed/nightmare.json). The deck puts a Vigilant Orc into each out-of-play deck and sets the rest of them, with both copies of Mugash's Rage, aside until stage 3A; Vigilant Orc, Methedras Lookout, Guard Warg and Patrolling Orcs
// take time counters off the current quest or punish the players for what comes out of the out-of-play decks. The base scenario's records (out-of-play decks, Mugash, Searches X) are in src/effects/authored/the-ring-maker/to-catch-an-orc.ts.
// Rules: rr.printed, rr.forced, rr.setup, rr.cannot, rr.then, rr.engaged, rr.first-player, rr.the-word-choose, rr.effects, rr.attachment-cards, rr.quest-advancement, rr.step-6-4-3, rm.time-x, rm.out-of-play-deck, rm.searches-x, faq.enemy-attacks-outside-combat, faq.lasting-effects
// (data/rules/entries.json); the readings are in docs/scenarios/the-ring-maker/to-catch-an-orc.md (To Catch an Orc Nightmare).
const VIGILANT_ORC = "902902";
const MUGASH_RAGE = "902909";
const STAGE_3A = "07064";
const MUGASH_NAME = "Mugash";
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const REFRESH: Condition = { kind: "phase", is: "Refresh" };
const READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
// "Searches X" (07027:A:2): the actor reveals the top X cards of his out-of-play deck and picks 1 of the others for his hand.
const searches = (amount: number): Extract<Instruction, { verb: "RevealOutOfPlay" }> => ({ verb: "RevealOutOfPlay", amount, chooseForHand: true });
// "Attach to the current quest. (Counts as a Condition attachment with the text: ...)" (07045:A:2).
const ATTACHES_TO_QUEST: Effect[] = [
  { id: "902908:whenRevealed:1", cardCode: "902908", lines: ["902908:A:2"], timing: "whenRevealed", instructions: [{ verb: "AttachToQuest" }] },
  { id: "902908:constant:1", cardCode: "902908", lines: ["902908:A:2"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
];

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 902901 To Catch an Orc Nightmare (setup card). Setup (the setup card's Setup runs before the quest card's, which keeps the Orc and shuffles each out-of-play deck at its end): every Vigilant Orc and both Mugash's Rage leave the encounter deck and lie aside, then each player shuffles 1 Vigilant Orc into his out-of-play deck.
  // Forced: when the players advance to stage 3A (by progress or by the jump) both Mugash's Rage are shuffled into the encounter deck.
  {
    id: "902901:setup:1",
    cardCode: "902901",
    lines: ["902901:A:2"],
    timing: "setup",
    instructions: [{ verb: "SetAsideFromDeck", code: VIGILANT_ORC }, { verb: "SetAsideFromDeck", code: MUGASH_RAGE }, { verb: "ShuffleCopyIntoOutOfPlayDecks", code: VIGILANT_ORC }],
  },
  { id: "902901:forced:1", cardCode: "902901", lines: ["902901:A:3"], timing: "forced", trigger: "stageRevealed", condition: { kind: "stageIsCurrent", code: STAGE_3A }, instructions: [{ verb: "ShuffleSetAsideIntoEncounterDeck", code: MUGASH_RAGE, all: true }] },

  // 902902 Vigilant Orc. Forced: after it enters the staging area (revealed, added, or returned there) it makes an immediate attack against the first player, dealt a shadow card, and stays in the staging area; if the attack destroys a character, 1 time counter comes off the current quest.
  { id: "902902:forced:1", cardCode: VIGILANT_ORC, lines: ["902902:A:1"], timing: "forced", trigger: "addedToStaging", subject: "self", instructions: [{ verb: "AttackFromStaging", target: "self", who: "firstPlayer", removeTimeIfDestroys: true }] },
  { id: "902902:forced:2", cardCode: VIGILANT_ORC, lines: ["902902:A:1"], timing: "forced", trigger: "returnedToStaging", subject: "self", instructions: [{ verb: "AttackFromStaging", target: "self", who: "firstPlayer", removeTimeIfDestroys: true }] },

  // 902903 Methedras Lookout. In the staging area it has: Forced: at the end of the refresh phase 1 time counter comes off the current quest. Shadow: the defending player chooses: exhaust a character he controls, or the attacking enemy returns to the staging area (out of combat, so it deals no damage).
  { id: "902903:forced:1", cardCode: "902903", lines: ["902903:A:1"], timing: "forced", trigger: "endOfPhase", condition: { kind: "all", conditions: [REFRESH, IN_STAGING] }, instructions: [{ verb: "RemoveTimeFromQuest", amount: 1 }] },
  {
    id: "902903:shadow:1",
    cardCode: "902903",
    lines: ["902903:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "exhaust", requires: { kind: "canPick", pick: READY_CHARACTER }, instructions: [{ verb: "Pick", pick: READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }] },
          { id: "staging", requires: { kind: "matches", card: "attacker", inStaging: false }, instructions: [{ verb: "ReturnToStaging", target: { kind: "attacker" } }] },
        ],
      },
    ],
  },

  // 902904 Guard Warg. Forced: after the player it is engaged with discards 1 or more cards from his out-of-play deck it makes an immediate attack (one for each discard, dealt a shadow card). Shadow: 1 damage to the defending character.
  { id: "902904:forced:1", cardCode: "902904", lines: ["902904:A:1"], timing: "forced", trigger: "outOfPlayDiscarded", condition: { kind: "engagedWithActor" }, instructions: [{ verb: "ImmediateAttack" }] },
  { id: "902904:shadow:1", cardCode: "902904", lines: ["902904:A:2"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }] },

  // 902905 Methedras Peak. X (its Threat) is the number of characters the first player controls, read live. Forced: after it leaves play as an explored location each player searches 3.
  { id: "902905:constant:1", cardCode: "902905", lines: ["902905:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { count: { type: "character", control: "you" } }, until: "whileSourceInPlay", target: "self" }] },
  { id: "902905:forced:1", cardCode: "902905", lines: ["902905:A:2"], timing: "forced", trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" }, instructions: [EACH_PLAYER([searches(3)])] },

  // 902906 Orc Trail. Forced: after it leaves play as an explored location the first player chooses an Orc enemy that is set aside or in the victory display and adds it to the staging area (not revealed); then, if he could, he searches 4.
  {
    id: "902906:forced:1",
    cardCode: "902906",
    lines: ["902906:A:1"],
    timing: "forced",
    trigger: "leftPlay",
    subject: "self",
    condition: { kind: "subjectExplored" },
    instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "PickOutOfPlayEnemy", trait: "Orc" }, { verb: "AddPickedToStaging" }, { ...searches(4), when: { kind: "thenResolves" } }],
  },

  // 902907 Mugash's Cunning. When Revealed: each player discards the top 3 cards of his out-of-play deck and each enemy discarded is added to the staging area; with no enemy added by any player the card gains surge. Shadow: +3 Attack and +3 Defense on the attacker until the end of the round.
  {
    id: "902907:whenRevealed:1",
    cardCode: "902907",
    lines: ["902907:A:1"],
    timing: "whenRevealed",
    instructions: [EACH_PLAYER([{ verb: "RevealOutOfPlay", amount: 3, discardAll: true }]), { verb: "GainSurge", when: { kind: "noneReturned" } }],
  },
  {
    id: "902907:shadow:1",
    cardCode: "902907",
    lines: ["902907:A:2"],
    timing: "shadow",
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfRound", target: "attacker" }, { verb: "ModifyStat", stat: "defense", amount: 3, until: "endOfRound", target: "attacker" }],
  },

  // 902908 Patrolling Orcs (Surge and Doomed 1 are keywords). It attaches to the current quest as a Condition (it leaves with that stage) and has: Forced: after a player engages an enemy he chooses: exhaust a character he controls, or remove 1 time counter from the current quest; an option that cannot change
  // anything is not offered.
  ...ATTACHES_TO_QUEST,
  {
    id: "902908:forced:1",
    cardCode: "902908",
    lines: ["902908:A:2"],
    timing: "forced",
    trigger: "engaged",
    subject: { type: "enemy", control: "any" },
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "exhaust", requires: { kind: "canPick", pick: READY_CHARACTER }, instructions: [{ verb: "Pick", pick: READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }] },
          timeOption(),
        ],
      },
    ],
  },

  // 902909 Mugash's Rage. When Revealed: if Mugash lies on a hero, the player who controls the hero unattaches and engages him, then he makes an immediate attack against that player (a shadow card is dealt); otherwise nothing happens. Shadow: the attacker cannot take damage until the end of the round.
  { id: "902909:whenRevealed:1", cardCode: MUGASH_RAGE, lines: ["902909:A:1"], timing: "whenRevealed", instructions: [{ verb: "EngageAttachedEnemy", name: MUGASH_NAME, attack: true }] },
  { id: "902909:shadow:1", cardCode: MUGASH_RAGE, lines: ["902909:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfRound", target: "attacker" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
