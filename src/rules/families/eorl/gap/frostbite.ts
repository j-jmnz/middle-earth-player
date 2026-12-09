// Rules: alep.frostbite, rr.exhausted (data/rules/entries.json); ledger lines 303097:B:1 to 303100:B:1, 303086:A:3, 303094:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md, Frostbite).
// Frostbite X: at the beginning of the round each player exhausts X ready characters they control, X the Frostbite value printed on the main quest stage in play. The stage is read where the effect runs (a stage reached in the middle of a round applies from the next round).
// A player with fewer ready characters exhausts all of them, and nothing is asked when no choice is left. The value is also the amount `frostbite` that Frantic Dunlending and Stumble in the Snow read.
import type { Amount, InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { printedOf } from "../../../core/printed.ts";
import { flagged } from "../../../core/state.ts";
import { characters } from "../../../combat/combat.ts";
import { frameScope, resolveAmount } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { exhaustCard } from "../../../interpret/player-verbs.ts";
import { askTarget } from "../../../windows/choices.ts";
import type { Focus } from "../../index.ts";

/** The Frostbite value of the main quest stage in play, 0 with no stage or a stage with no keyword. */
export function frostbiteOf(state: ScenarioState, ctx: ReduceContext): number {
  const stage = state.questStage ? state.cards[state.questStage] : undefined;
  return stage ? (printedOf(ctx.cards, stage.code).keywords.frostbite ?? 0) : 0;
}

/** The amount `frostbite`: the family's own read, or null for any other amount. */
export function frostbiteAmount(state: ScenarioState, amount: Exclude<Amount, number>, ctx: ReduceContext): number | null {
  return amount.frostbite === true ? frostbiteOf(state, ctx) : null;
}

/** The ready characters the seat controls that can be exhausted. */
export function readyCharacters(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  return characters(state, seat, ctx.cards).filter((id) => state.cards[id]?.exhausted === false && !flagged(state, id, "cannotExhaust"));
}

/** ExhaustCharacters: the actor exhausts `amount` ready characters they control, one choice at a time (the answer comes back as `focus.chosen`); all of them when they have no more than that. */
export function exhaustCharacters(state: ScenarioState, instruction: InstructionOf<"ExhaustCharacters">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const wanted = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  const ready = readyCharacters(state, focus.seat, ctx);
  if (wanted <= 0 || ready.length === 0) return state;
  const exhaust = (from: ScenarioState, id: string): ScenarioState => {
    steps.push({ kind: "exhaust", seat: focus.seat, cardId: id, cause: currentCause(steps, UNATTRIBUTED) });
    return exhaustCard(from, id);
  };
  if (ready.length <= wanted) return ready.reduce(exhaust, state);
  if (!focus.chosen || !ready.includes(focus.chosen)) return askTarget(state, { instruction: { verb: "ExhaustCharacters", amount: wanted }, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, ready);
  const next = exhaust(state, focus.chosen);
  return wanted > 1 ? exhaustCharacters(next, { verb: "ExhaustCharacters", amount: wanted - 1 }, { ...focus, chosen: undefined }, ctx, steps) : next;
}
