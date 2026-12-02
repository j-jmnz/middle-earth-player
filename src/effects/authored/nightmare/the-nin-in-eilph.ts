import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { timeOption } from "../the-ring-maker/time-option.ts";
import { stageThree, stageTwo } from "../the-ring-maker/the-nin-in-eilph.ts";

// The Nîn-in-Eilph Nightmare (deck 9034, data/printed/nightmare.json). The setup card brings the Ancient Marsh-dweller to the staging area when the players reach a stage 2A; side B is the recipe the build applies (its lines are inert). The two quest cards (Through the Marsh 903408 and Lost in the
// Swanfleet 903409) take the places of 08096 and 08098 and join the random stage sets of the scenario's own stages (src/effects/authored/the-ring-maker/the-nin-in-eilph.ts). The cards that gain a Forced effect in the staging area or in the victory display hear the stages revealed through `afterStageRevealed`
// and `timeCountersRemoved` (ring-maker family). The readings are in docs/scenarios/the-ring-maker/the-nin-in-eilph.md (Nightmare).
// Rules: rm.time-x, rm.parallel-stages, rr.forced, rr.cannot, rr.effects, rr.cancel, rr.shadow-effects, rr.in-play-and-out-of-play, rr.victory, faq.victory-display, faq.reveal-and-add, faq.lasting-effects (data/rules/entries.json).
const MARSH_DWELLER = "08103";
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const IN_VICTORY: Condition = { kind: "sourceIn", zone: "victory" };
const SELF_ENGAGED: Condition = { kind: "sourceIn", zone: "engaged" };
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const MARSH: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Ancient Marsh-dweller"] };
const STAGING_LOCATION: PickSpec = { type: "location", control: "any", stagingOnly: true };
const CREATURE_IN_PLAY: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Creature" };
const TO_STAGE_TWO: Condition = { kind: "matches", card: "subject", pick: { type: "card", control: "any", names: ["Through the Marsh"] } };
const CANNOT_READY: Instruction = { verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "endOfRound", target: "defender" };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 903401 setup card. A:2: when the quest reaches a stage 2A (from stage 1, or from another stage 2 that swaps) the Ancient Marsh-dweller joins the staging area from out of play or from an engagement; its damage stays (a copy already staged is not moved).
  {
    id: "903401:forced:1",
    cardCode: "903401",
    lines: ["903401:A:2"],
    timing: "forced",
    trigger: "stageRevealed",
    condition: TO_STAGE_TWO,
    instructions: [{ verb: "AddSetAsideToStaging", code: MARSH_DWELLER, outOfPlay: true }, { verb: "Pick", pick: MARSH }, { verb: "ReturnToStaging", target: { kind: "picked" } }],
  },

  // 903402 Deadly Marsh Adder. A:1: after it engages you, you discard a damaged character you control (none: nothing). A:2: after the players advance to a quest stage it returns to the staging area from an engagement.
  { id: "903402:forced:1", cardCode: "903402", lines: ["903402:A:1"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "Pick", pick: { type: "character", control: "you", damaged: true } }, { verb: "Discard", target: { kind: "picked" } }] },
  { id: "903402:forced:2", cardCode: "903402", lines: ["903402:A:2"], timing: "forced", trigger: "afterStageRevealed", condition: SELF_ENGAGED, instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] },

  // 903403 Swarms of Mosquitoes. A:2: while it lies in the victory display it hears the next stage reached and returns to the staging area (not revealed; it leaves the victory display).
  { id: "903403:forced:1", cardCode: "903403", lines: ["903403:A:2"], timing: "forced", trigger: "afterStageRevealed", fromVictory: true, condition: IN_VICTORY, instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] },

  // 903404 Desolate Meadow. A:1: in the staging area, after time counters come off the current quest, 2 damage is healed from each Creature enemy in play (staged or engaged). Shadow: an attack that destroys a character takes all progress off the current quest.
  { id: "903404:forced:1", cardCode: "903404", lines: ["903404:A:1"], timing: "forced", trigger: "timeCountersRemoved", condition: IN_STAGING, instructions: [{ verb: "Each", pick: CREATURE_IN_PLAY, instructions: [{ verb: "Heal", amount: 2, target: "picked" }] }] },
  { id: "903404:shadow:1", cardCode: "903404", lines: ["903404:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "RemoveAllQuestProgress", when: { kind: "x", min: 1 } }] }] },

  // 903405 Peat Bog. A:1: in the staging area, after the players advance to a quest stage each player discards 1 card at random from his hand.
  { id: "903405:forced:1", cardCode: "903405", lines: ["903405:A:1"], timing: "forced", trigger: "afterStageRevealed", condition: IN_STAGING, instructions: [EACH_PLAYER([{ verb: "DiscardRandomFromHand" }])] },

  // 903406 Quicksand. A:1: the first player chooses to remove 1 time counter from the current quest (offered while one is there) or to remove each character with 3 or more Willpower from the quest (offered while one is committed). Shadow: the defending character cannot ready until the end of the round.
  {
    id: "903406:whenRevealed:1",
    cardCode: "903406",
    lines: ["903406:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          timeOption(),
          { id: "remove", requires: { kind: "canPick", pick: { type: "character", control: "any", committed: true, minWillpower: 3 } }, instructions: [{ verb: "Each", pick: { type: "character", control: "any", committed: true, minWillpower: 3 }, instructions: [{ verb: "RemoveFromQuest" }] }] },
        ],
      },
    ],
  },
  { id: "903406:shadow:1", cardCode: "903406", lines: ["903406:A:2"], timing: "shadow", instructions: [CANNOT_READY] },

  // 903407 Rotten Stench. A:1: the topmost location in the encounter discard pile returns to the staging area (not revealed), then each location in the staging area gets +1 Threat until the end of the phase. Shadow: 1 damage to the defending character.
  { id: "903407:whenRevealed:1", cardCode: "903407", lines: ["903407:A:1"], timing: "whenRevealed", instructions: [{ verb: "AddTopmostFromDiscard", cardType: "location" }, { verb: "ModifyStat", stat: "threat", amount: 1, until: "endOfPhase", holders: STAGING_LOCATION }] },
  { id: "903407:shadow:1", cardCode: "903407", lines: ["903407:A:2"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }] },

  // 903408 Through the Marsh (stage 2). The same four lines as the stages 2 of the scenario; B:3 allies enter play exhausted.
  ...stageTwo("903408", [{ verb: "ModifyStat", stat: "alliesEnterExhausted", amount: 1, until: "whileSourceInPlay", target: "table" }]),

  // 903409 Lost in the Swanfleet (stage 3). B:3: no When Revealed or Shadow effect of a treachery card can be canceled (the cancel of the whole card is not barred).
  ...stageThree("903409"),
  { id: "903409:constant:2", cardCode: "903409", lines: ["903409:B:3"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "treacheryUncancelable", amount: 1, until: "whileSourceInPlay", target: "table" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];

