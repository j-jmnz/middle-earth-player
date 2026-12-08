// Rules: alep.steeds, alep.wild-steeds, alep.capturing-steeds, rr.move (data/rules/entries.json); ledger lines 302054:A:3 to 302070:B:2 (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Steeds).
// The two verbs of the steeds: MoveSteeds ("move a steed from A to B") and CaptureSteeds ("captures its steeds"). A move takes as many steeds as the source holds and never blocks the rest of the effect.
import type { Instruction, InstructionOf } from "../../../catalog/boundary.ts";
import { UNATTRIBUTED, currentCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";
import { askTarget } from "../../windows/choices.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import { frameScope, refCard, resolveAmount, type AmountScope } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { CAPTURED_STEEDS, WILD_STEEDS, clearNote, enemiesInPlay, moveSteeds, noteCard, received, setSteeds, steedsCard, steedsOn } from "./steeds.ts";

type Verb<Name extends Instruction["verb"]> = InstructionOf<Name>;

/** The card a steed reference names: Wild Steeds, Captured Steeds, or the card the scope's reference reads; null when none is there. */
function steedCard(state: ScenarioState, ref: "self" | "picked" | "subject" | "attacker" | "activeLocation" | "wild" | "captured", scope: AmountScope): string | null {
  if (ref === "wild") return steedsCard(state, WILD_STEEDS);
  if (ref === "captured") return steedsCard(state, CAPTURED_STEEDS);
  const id = refCard(state, ref, scope);
  return id != null && state.cards[id] ? id : null;
}

/** The steeds on the card a reference of the amount `steeds` names (the family's amount hook, steeds-reads.ts). */
export function steedsRead(state: ScenarioState, ref: "self" | "picked" | "subject" | "attacker" | "activeLocation" | "wild" | "captured", scope: AmountScope): number {
  const id = steedCard(state, ref, scope);
  return id == null ? 0 : steedsOn(state, id);
}

/** One steed goes to a card: an enemy that receives it has its own (the sweep gives it none). */
function give(state: ScenarioState, from: string | null, to: string, amount: number): ScenarioState {
  const moved = from == null ? setSteeds(state, to, steedsOn(state, to) + amount) : moveSteeds(state, from, to, amount);
  return received(moved, to);
}

/**
 * Several enemies take a steed one after the other (each enemy a move gives one to, each enemy that captures). The oldest goes first, unless the steeds run short (`supply`: how many can still be taken, more than none and fewer than the enemies left): then the first player chooses
 * which enemy is next, asked one at a time with the enemies still owed marked (`steedDue`). The instruction runs again with the choice, as every verb that asks for a card does (askTarget).
 */
function inOrder(state: ScenarioState, instruction: Instruction, focus: Focus, ids: readonly string[], supply: (state: ScenarioState) => number, act: (state: ScenarioState, id: string) => ScenarioState, steps: EngineStep[]): ScenarioState {
  const chosen = focus.chosen != null && ids.includes(focus.chosen) && flagged(state, focus.chosen, "steedDue") ? focus.chosen : null;
  let next = chosen == null ? state : act(clearNote(state, chosen, "steedDue"), chosen);
  const left = chosen == null ? ids : ids.filter((id) => id !== chosen && flagged(next, id, "steedDue"));
  const scarce = (list: readonly string[]): boolean => list.length > 1 && supply(next) > 0 && supply(next) < list.length;
  if (scarce(left)) {
    if (chosen == null) left.forEach((id) => (next = noteCard(next, id, "steedDue")));
    return askTarget(next, { instruction, seat: next.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, left);
  }
  for (const id of left) next = act(clearNote(next, id, "steedDue"), id);
  return next;
}

/** MoveSteeds: `bank` makes the steeds from the supply; `eachEnemy` gives one steed to each enemy in play while the source holds any (the first player chooses who gets them when they run short). */
export function moveSteedsVerb(state: ScenarioState, instruction: Verb<"MoveSteeds">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const scope = frameScope(state, focus.seat, focus.sourceId);
  const from = instruction.from === "bank" ? null : steedCard(state, instruction.from, scope);
  if (instruction.from !== "bank" && from == null) return state;
  const amount = instruction.all === true && from != null ? steedsOn(state, from) : instruction.amount == null ? 1 : resolveAmount(state, instruction.amount, scope, ctx);
  if (amount <= 0) return state;
  if (instruction.to === "eachEnemy") return inOrder(state, instruction, focus, enemiesInPlay(state, ctx.cards), (now) => (from == null ? Infinity : steedsOn(now, from)), (now, id) => (from == null || steedsOn(now, from) > 0 ? give(now, from, id, 1) : now), steps);
  const to = steedCard(state, instruction.to, scope);
  if (to == null) return state;
  // Only an enemy that receives a steed has it marked as its own (the sweep gives it none); the objectives and the other cards are no enemy.
  return ctx.cards.get(state.cards[to]?.code ?? "")?.type === "enemy" ? give(state, from, to, amount) : from == null ? setSteeds(state, to, steedsOn(state, to) + amount) : moveSteeds(state, from, to, amount);
}

/** One enemy captures its steeds (alep.capturing-steeds): all of them move to Captured Steeds, then one moves from Wild Steeds to the enemy. */
function capture(state: ScenarioState, id: string): ScenarioState {
  const captured = steedsCard(state, CAPTURED_STEEDS);
  const wild = steedsCard(state, WILD_STEEDS);
  if (captured == null || !state.cards[id]) return state;
  const emptied = moveSteeds(state, id, captured, steedsOn(state, id));
  return wild == null ? emptied : received(moveSteeds(emptied, wild, id, 1), id);
}

/** CaptureSteeds: the enemy `of` names (the source by default), or each enemy in play or in the staging area (the first player chooses the order when Wild Steeds holds fewer steeds than there are enemies). */
export function captureSteedsVerb(state: ScenarioState, instruction: Verb<"CaptureSteeds">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const scope = frameScope(state, focus.seat, focus.sourceId);
  if (instruction.each != null) return inOrder(state, instruction, focus, enemiesInPlay(state, ctx.cards, instruction.each === "enemyInStaging"), (now) => steedsOn(now, steedsCard(now, WILD_STEEDS) ?? ""), capture, steps);
  const id = refCard(state, instruction.of ?? "self", scope);
  return id != null && ctx.cards.get(state.cards[id]?.code ?? "")?.type === "enemy" ? capture(state, id) : state;
}
