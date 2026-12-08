import type { Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { withCopies } from "../reprint.ts";
import { CLUE_CARDS } from "./the-aldburg-plot-clues.ts";
import { SIDE_QUEST_RECORDS, STAGES } from "./the-aldburg-plot-quest.ts";
import { EACH_PLAYER, HERO_WITH_CLUE, clues } from "./the-aldburg-plot-kit.ts";

// Records for The Aldburg Plot (Oaths of the Rohirrim part 4, fan-made; no campaign card). Every line is read from the scan ledger (data/printed/oaths-of-the-rohirrim.json); a line a template already writes (pnpm data build) or another card prints word for word needs no record here. The three quest
// cards and the six side quests are in the-aldburg-plot-quest.ts, the eight double-sided Clue cards in the-aldburg-plot-clues.ts, the shared pieces in the-aldburg-plot-kit.ts. The Clue system is the eorl family's (src/rules/families/eorl/clues.ts, clue-flip.ts, clue-sweep.ts, clue-pick.ts); the readings of
// each line are in docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md.
// Rules: rr.objective-cards, rr.forced, rr.shadow-effects, rr.surge, rr.travel, rr.modifiers, rr.first-player, rr.in-play-and-out-of-play (data/rules/entries.json).
const SELF_STAT = (stat: "threat" | "attack", amount: number): Instruction => ({ verb: "ModifyStat", stat, amount, until: "whileSourceInPlay", target: "self" });
// "Forced: After <this> attacks and destroys a character you control, <effect> each hero you control with a Clue objective": the destroyed character is the subject and its controller the actor.
const DESTROYS_MY_CHARACTER = { trigger: "characterDestroyedByAttack", subject: { type: "character", control: "you" }, condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", isSource: true } } } as const satisfies Partial<Effect>;
const ATTACKER_PLUS = (amount: number, when?: Extract<Instruction, { verb: "ModifyStat" }>["when"]): Instruction => ({ verb: "ModifyStat", stat: "attack", amount, until: "endOfAttack", target: "attacker", ...(when ? { when } : {}) });
// "Each player must discard the lowest printed cost ally they control. If no allies with a printed cost of 2 or higher were discarded this way, <it> gains surge": the discard of an ally of printed cost 2 or more is counted (`counted`), so `noneDiscarded` holds when no such ally went.
const COSTLY_ALLY: PickSpec = { type: "ally", control: "you", minCost: 2 };
const LOWEST_ALLY_DISCARDED: Instruction = EACH_PLAYER([
  { verb: "Pick", pick: { type: "ally", control: "you", printedCost: "lowest" } },
  { verb: "Discard", target: { kind: "picked" }, counted: true, when: { kind: "matches", card: "picked", pick: COSTLY_ALLY } },
  { verb: "DiscardPicked", when: { kind: "not", condition: { kind: "matches", card: "picked", pick: COSTLY_ALLY } } },
]);

const ENCOUNTER: readonly Effect[] = [
  // 301026 Town Guard, 301027 Dunlending Agents. A:1 +2 Threat (Attack) while the players control 2 or more Clues. A:2 after it destroys a character the controller discards 1 resource from (deals 1 damage to) each hero they control with a Clue objective.
  { id: "301026:constant:1", cardCode: "301026", lines: ["301026:A:1"], timing: "constant", condition: clues(2), instructions: [SELF_STAT("threat", 2)] },
  { id: "301026:forced:1", cardCode: "301026", lines: ["301026:A:2"], timing: "forced", ...DESTROYS_MY_CHARACTER, instructions: [{ verb: "Each", pick: { ...HERO_WITH_CLUE, hasResources: true }, instructions: [{ verb: "DiscardResources", amount: 1, target: "picked" }] }] },
  { id: "301027:constant:1", cardCode: "301027", lines: ["301027:A:1"], timing: "constant", condition: clues(2), instructions: [SELF_STAT("attack", 2)] },
  { id: "301027:forced:1", cardCode: "301027", lines: ["301027:A:2"], timing: "forced", ...DESTROYS_MY_CHARACTER, instructions: [{ verb: "Each", pick: HERO_WITH_CLUE, instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }] }] },
  // 301028 Aldburg Malcontent. A:1 When Revealed: with 3 or more Clues it gains surge. A:2 Shadow: with 2 or more Clues it returns to the staging area after the attack.
  { id: "301028:whenRevealed:1", cardCode: "301028", lines: ["301028:A:1"], timing: "whenRevealed", instructions: [{ verb: "GainSurge", when: clues(3) }] },
  { id: "301028:shadow:1", cardCode: "301028", lines: ["301028:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", when: clues(2), instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] }] },
  // 301029 Misty Street. A:1 When Revealed: the first player's highest printed cost ally loses its attachments and tokens and lies facedown under this location. A:2 after it leaves play the ally returns, ready. A:3 Shadow: the defending player discards a non-Clue attachment they control.
  {
    id: "301029:whenRevealed:1",
    cardCode: "301029",
    lines: ["301029:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "Pick", pick: { type: "ally", control: "you", printedCost: "highest" } }, { verb: "HoldPickedUnder", returnsReady: true, copiesAllowed: true }],
  },
  { id: "301029:forced:1", cardCode: "301029", lines: ["301029:A:2"], timing: "forced", trigger: "leftPlay", subject: "self", instructions: [] },
  { id: "301029:shadow:1", cardCode: "301029", lines: ["301029:A:3"], timing: "shadow", instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you", clue: false } }, { verb: "DiscardPicked" }] },
  // 301030 Well-lit Hall. A:1 while in the staging area no quest card takes more than 3 progress in a quest resolution. A:2 Shadow: +1 Attack (+2 against a defender with a Clue attachment).
  { id: "301030:constant:1", cardCode: "301030", lines: ["301030:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "staging" }, instructions: [{ verb: "ModifyStat", stat: "questingProgressCap", amount: 3, until: "whileSourceInPlay", target: "table" }] },
  { id: "301030:shadow:1", cardCode: "301030", lines: ["301030:A:2"], timing: "shadow", instructions: [ATTACKER_PLUS(1), ATTACKER_PLUS(1, { kind: "matches", card: "defender", pick: { type: "character", control: "any", hasClue: true } })] },
  // 301031 Decrepit Hovel. A:1 ally resource costs are paid from a single hero's pool. A:2 Shadow: the defending player discards 1 resource from a hero they control.
  { id: "301031:constant:1", cardCode: "301031", lines: ["301031:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "allyOneHero", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "301031:shadow:1", cardCode: "301031", lines: ["301031:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: { type: "hero", control: "you", hasResources: true } }, { verb: "DiscardResources", amount: 1, target: "picked" }] },
  // 301032 Taken by the Night. A:1 When Revealed: each player discards the ally they control with the lowest printed cost; with no ally of printed cost 2 or more discarded it gains surge. A:2 Shadow: +1 Attack (+2 attacking from the staging area).
  { id: "301032:whenRevealed:1", cardCode: "301032", lines: ["301032:A:1"], timing: "whenRevealed", instructions: [LOWEST_ALLY_DISCARDED, { verb: "GainSurge", when: { kind: "noneDiscarded" } }] },
  { id: "301032:shadow:1", cardCode: "301032", lines: ["301032:A:2"], timing: "shadow", instructions: [ATTACKER_PLUS(1), ATTACKER_PLUS(1, { kind: "fromStaging", attacking: true })] },
  // 301034 Sudden Ambush. A:1 When Revealed: the first player chooses to raise their threat by 4 or the topmost enemy in the encounter discard pile engages them and attacks at once, the ready character with the highest Willpower defending. A:2 Shadow: resolve that When Revealed effect.
  {
    id: "301034:whenRevealed:1",
    cardCode: "301034",
    lines: ["301034:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ActAs", who: "firstPlayer" },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "threat", instructions: [{ verb: "RaiseThreat", amount: 4, who: "actor" }] },
          { id: "attack", requires: { kind: "canPick", pick: { type: "enemy", control: "any", from: "encounterDiscard" } }, instructions: [{ verb: "EngageDiscardedAndAttack", defender: "highestWillpower" }] },
        ],
      },
    ],
  },
  { id: "301034:shadow:1", cardCode: "301034", lines: ["301034:A:2"], timing: "shadow", instructions: [{ verb: "ResolveWhenRevealed", card: "self" }] },
  // 301033 False Lead. A:2 When Revealed: each player removes a hero they control with a Clue from the quest, then exhausts a ready hero that is not committed.
  { id: "301033:whenRevealed:1", cardCode: "301033", lines: ["301033:A:2"], timing: "whenRevealed", instructions: [EACH_PLAYER([{ verb: "Pick", pick: { ...HERO_WITH_CLUE, committed: true } }, { verb: "RemoveFromQuest" }]), EACH_PLAYER([{ verb: "Pick", pick: { type: "hero", control: "you", state: "ready", committed: false } }, { verb: "Exhaust", target: { kind: "picked" } }])] },
];

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies([...STAGES, ...SIDE_QUEST_RECORDS, ...CLUE_CARDS, ...ENCOUNTER]);
export const AUTHORED_REPLACES: readonly string[] = [];
