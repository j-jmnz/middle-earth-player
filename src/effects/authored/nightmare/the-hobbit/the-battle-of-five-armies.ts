import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// The Battle of Five Armies Nightmare (deck 9060, data/printed/nightmare.json). The setup card's A:1 and its side B are the deck-building text (inert). A:2: at stage 5b it takes 1 progress in place of each removal of progress from a quest stage, and A:3 to A:7 lose the game at 5, 7, 9 or 11
// progress. The cards use the armies family (src/rules/families/armies) and the vocabulary of the box's records (../../the-hobbit/the-battle-of-five-armies.ts). The readings are in docs/scenarios/the-hobbit/the-battle-of-five-armies.md (Nightmare).
// Rules: hob.multiple-stages-in-play, hob.current-quest-stage, rr.when, rr.effects, rr.cannot, rr.optional-engagement, rr.step-5-3, rr.travel, rr.step-4-2, rr.in-player-order, rr.defending-player, rr.attacks-outside-the-combat-phase, rr.step-6-4-2, rr.step-6-4-3, rr.destroy, rr.ownership-and-control,
// rr.lasting-effects, rr.modifiers, faq.lasting-effects, faq.enemy-attacks-outside-combat (data/rules/entries.json).
const STAGE_5 = "132079";
const BOLG: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Bolg"] };
const THIS_ENEMY: PickSpec = { type: "enemy", control: "any", isSource: true };
const A_CHARACTER: PickSpec = { type: "character", control: "any" };
const STAGES_NO_PROGRESS = { stagesNoProgress: true } as const;
const EACH_PLAYER = (instructions: Extract<Effect["instructions"][number], { verb: "ForEachPlayer" }>["instructions"]) => ({ verb: "ForEachPlayer" as const, order: "firstFirst" as const, instructions });
const DESTROYED: Condition = { kind: "x", min: 1 };
// X for the number of players in the game: 1 player 5, 2 players 7, 3 players 9, 4 players 11.
const LOSING_PROGRESS = { players: true, times: 2, plus: 3 } as const;

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 906001 setup card. A:2: while stage 5b is the current stage it holds the flag that takes each removal of progress from a quest stage (families/nightmare/progress-redirect.ts). A:3 to A:7: the players lose when it holds X progress, X read for the players in the game now.
  { id: "906001:constant:1", cardCode: "906001", lines: ["906001:A:2"], timing: "constant", condition: { kind: "stageIsCurrent", code: STAGE_5 }, instructions: [{ verb: "ModifyStat", stat: "progressRemovalToSelf", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "906001:constant:2",
    cardCode: "906001",
    lines: ["906001:A:3", "906001:A:4", "906001:A:5", "906001:A:6", "906001:A:7"],
    timing: "constant",
    condition: { kind: "not", condition: { kind: "less", left: { stat: "progress", of: "self" }, right: LOSING_PROGRESS } },
    instructions: [{ verb: "LoseGame", reason: "The Battle of Five Armies Nightmare: the players lost" }],
  },

  // 906002 Great Warg. A:1: after it attacks and destroys a character, all progress is removed from the current quest. A:2 (Shadow): the defending player chooses and discards 1 attachment he controls.
  {
    id: "906002:forced:1",
    cardCode: "906002",
    lines: ["906002:A:1"],
    timing: "forced",
    trigger: "characterDestroyedByAttack",
    subject: A_CHARACTER,
    condition: { kind: "matches", card: "other", pick: THIS_ENEMY },
    instructions: [{ verb: "RemoveAllQuestProgress" }],
  },
  {
    id: "906002:shadow:1",
    cardCode: "906002",
    lines: ["906002:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you" }, when: { kind: "canPick", pick: { type: "attachment", control: "you" } } }, { verb: "DiscardPicked", when: { kind: "canPick", pick: { type: "attachment", control: "you" } } }],
  },

  // 906003 Frenzied Warg-Rider. A:1: when it attacks, 1 progress comes off each quest stage in play. A:2 (Shadow): 1 damage to the defending character, 2 when the current quest has no progress.
  { id: "906003:forced:1", cardCode: "906003", lines: ["906003:A:1"], timing: "forced", trigger: "attacks", subject: "self", instructions: [{ verb: "RemoveProgressFromStages", amount: 1 }] },
  {
    id: "906003:shadow:1",
    cardCode: "906003",
    lines: ["906003:A:2"],
    timing: "shadow",
    instructions: [
      { verb: "DamageCard", amount: 1, target: "defender", when: { kind: "currentQuestProgress", is: "some" } },
      { verb: "DamageCard", amount: 2, target: "defender", when: { kind: "currentQuestProgress", is: "none" } },
    ],
  },

  // 906004 Gundabad Elite. A:1: it cannot be optionally engaged. A:2: at the end of the round, while it is in the staging area, the first player removes 2 progress from the current quest or it attacks him (the removal is open with 2 progress to remove, and at stage 5b always: the instruction then places 1 progress on the setup card, 906001:A:2).
  { id: "906004:constant:1", cardCode: "906004", lines: ["906004:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "906004:forced:1",
    cardCode: "906004",
    lines: ["906004:A:2"],
    timing: "forced",
    trigger: "endOfRound",
    condition: { kind: "sourceIn", zone: "staging" },
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "remove", requires: { kind: "any", conditions: [{ kind: "stageProgress", min: 2 }, { kind: "stageIsCurrent", code: STAGE_5 }] }, instructions: [{ verb: "RemoveProgressFromQuest", amount: 2 }] },
          { id: "attack", instructions: [{ verb: "AttackFromStaging", target: "self", who: "firstPlayer" }] },
        ],
      },
    ],
  },

  // 906005 Embattled Valley. A:1: at the end of the round each player assigns X damage among his heroes, X the quest stages in play with no progress. A:2 (Travel): the players exhaust X ready characters, chosen by the first player (the cost is unpayable with fewer).
  {
    id: "906005:forced:1",
    cardCode: "906005",
    lines: ["906005:A:1"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [{ verb: "AssignDamage", amount: STAGES_NO_PROGRESS, pick: { type: "hero", control: "you" }, who: "eachSeat" }],
  },
  {
    id: "906005:travel:1",
    cardCode: "906005",
    lines: ["906005:A:2"],
    timing: "travel",
    instructions: [{ verb: "Repeat", times: STAGES_NO_PROGRESS, instructions: [{ verb: "Pick", pick: { type: "character", control: "any", state: "ready", who: "firstPlayer" } }, { verb: "Exhaust", target: { kind: "picked" } }] }],
  },

  // 906006 Eastern Ridge. A:1: at the end of the round each player raises his threat by 1 for each quest stage in play with no progress. A:2 (Shadow): until the end of the phase the attacking enemy gets +1 Defense for each such stage (counted as the shadow resolves).
  { id: "906006:forced:1", cardCode: "906006", lines: ["906006:A:1"], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "RaiseThreat", amount: STAGES_NO_PROGRESS, who: "eachSeat" }] },
  { id: "906006:shadow:1", cardCode: "906006", lines: ["906006:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "defensePerBareStage", amount: 1, until: "endOfPhase", target: "attacker" }] },

  // 906007 Dread Has Come! A:1: Bolg attacks each player in turn, with shadow cards; when at least 1 character is destroyed no progress can be placed on the current quest for the rest of the round. A:2 (Shadow) is a template.
  {
    id: "906007:whenRevealed:1",
    cardCode: "906007",
    lines: ["906007:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: BOLG },
      EACH_PLAYER([{ verb: "AttackFromStaging", orEngaged: true, tallyDestroyed: true }]),
      { verb: "ModifyStat", stat: "noProgressOnCurrentQuest", amount: 1, until: "endOfRound", target: "table", when: DESTROYED },
    ],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
