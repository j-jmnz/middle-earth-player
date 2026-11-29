// Rules: vom.racing-x-tests, vom.racing-x-tests-example, rr.running-out-of-cards (data/rules/entries.json); ledger lines 22075:B:2 to 22080:B:2, 22072:A:1, 22072:A:2 (docs/scenarios/vengeance-of-mordor/challenge-of-the-wainriders.md, Readings).
// A racing X test: the first player exhausts one ready character he controls, the top X cards of the encounter deck are discarded (X the character's stat), and the results printed in their lower-right corners are counted. The table keeps the outcome (`racePassed`, `raceFailed`)
// for the instructions that follow in the record.
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { modifiedStat } from "../../core/keywords.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { exhaustCard } from "../../interpret/player-verbs.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { askTarget } from "../../windows/choices.ts";
import { discardTopCards } from "../uncharted/cards.ts";
import type { Focus } from "../index.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

const READY_CHARACTER = { type: "character", control: "you", state: "ready" } as const;

/** Notes the outcome of the test on the table, in place of the last one's. */
function noted(state: ScenarioState, passed: boolean): ScenarioState {
  const kept = state.modifiers.filter((modifier) => !(modifier.instanceId === "table" && (modifier.stat === "racePassed" || modifier.stat === "raceFailed")));
  return { ...state, modifiers: [...kept, { instanceId: "table", sourceId: "table", stat: passed ? "racePassed" : "raceFailed", amount: 1, until: "endOfRound" }] };
}

/** The results the test needs: `base`, one more for each stage completed this round (`perStageDone`) and one more for each card in the staging area that holds `racingExtraResult` (22072:A:1). */
export function required(state: ScenarioState, instruction: Pick<Verb<"RacingTest">, "base" | "perStageDone">): number {
  const extra = state.staging.reduce((total, id) => total + heldAmount(state, id, "racingExtraResult"), 0);
  return instruction.base + extra + (instruction.perStageDone ? heldAmount(state, "table", "circuitDoneRound") : 0);
}

/** RacingTest: the first player chooses the ready character he controls to exhaust (nobody is asked with one; with none X is 0), the top X encounter cards are discarded, and the discarded cards that show the wanted result (a WILD counts as both) are counted against what the test requires. */
export function racingTest(state: ScenarioState, instruction: Verb<"RacingTest">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seat = state.firstPlayer;
  const candidates = pickCandidates(state, READY_CHARACTER, seat, [], focus.sourceId, ctx);
  const chosen = focus.chosen && candidates.includes(focus.chosen) ? focus.chosen : candidates.length === 1 ? candidates[0] : undefined;
  if (candidates.length > 1 && !chosen) return askTarget(state, { instruction, seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, candidates);
  const card = chosen ? state.cards[chosen] : undefined;
  const x = card ? Math.max(0, modifiedStat(state, card, instruction.stat, ctx.cards)) : 0;
  const exhausted = chosen ? exhaustCard(state, chosen) : state;
  const { state: next, ids } = discardTopCards(exhausted, x, "shuffle", steps, ctx);
  const wanted = ids.filter((id) => {
    const mark = printedOf(ctx.cards, next.cards[id]?.code ?? "").keywords.racingMark;
    return mark === "wild" || mark === instruction.result;
  }).length;
  const needed = required(next, instruction);
  steps.push({ kind: "raceTest", seat, characterId: chosen ?? null, stat: instruction.stat, result: instruction.result, x, discardedIds: ids, marked: wanted, needed, success: wanted >= needed });
  return noted(next, wanted >= needed);
}
