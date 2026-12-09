// Rules: rr.step-6-4-3, rr.step-6-4-4, rr.then (data/rules/entries.json); ledger lines 303072:A:2, 303080:A:2, 303081:A:1.
// The verbs of the player cards of The Gap of Rohan (src/catalog/families/eorl.ts): `DrawAndPick` (Nob), `ReturnIfNoDamage` (Bree-land Protector) and `PickOther` (A Stout Heart).
import type { Instruction } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import { announceAllyLeft } from "../../../core/ally-left.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { frameScope } from "../../../interpret/amounts.ts";
import { drawVerb } from "../../../interpret/effect-verbs.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { patchTop, topFrame } from "../../../windows/windows.ts";
import type { Focus } from "../../index.ts";

// The card is the one the running effect picked last: a later `when` that matches `picked` reads it.
function withPicked(state: ScenarioState, id: string): ScenarioState {
  const data = topFrame(state)?.data;
  return data?.kind === "effect" ? patchTop(state, { data: { ...data, picked: [...(data.picked ?? []), id] } }) : state;
}

/** DrawAndPick: the actor draws 1 card, and the card drawn is the card picked last. Nothing is picked when no card was drawn (an empty deck, a draw that is barred). */
export function drawAndPick(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const before = new Set(state.seats[focus.seat]?.hand ?? []);
  const drawn = drawVerb(state, { verb: "Draw" }, focus.seat, ctx, steps);
  const id = (drawn.seats[focus.seat]?.hand ?? []).find((card) => !before.has(card));
  return id ? withPicked(drawn, id) : drawn;
}

/**
 * ReturnIfNoDamage: run in a Response, it waits on the attack in progress for the card that used it (`of`). Run after the attack, it returns that card to its owner's hand when the combat damage of the attack was 0 ("this attack deals no damage",
 * rr.step-6-4-3: the damage placed on the defending character or the hero, as the effect reads it, not the damage of a shadow effect). The card stays when it left play meanwhile.
 */
export function returnIfNoDamage(state: ScenarioState, instruction: Extract<Instruction, { verb: "ReturnIfNoDamage" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (instruction.of == null) {
    const attack = state.pendingAttack;
    if (!attack || !focus.sourceId) return state;
    return { ...state, pendingAttack: { ...attack, after: [...(attack.after ?? []), { ...instruction, of: focus.sourceId, when: { kind: "not", condition: { kind: "dealt" } } }], afterCause: attack.afterCause ?? currentCause(steps, UNATTRIBUTED) } };
  }
  const card = state.cards[instruction.of];
  if (!card || !inPlay(card.zone) || card.controller == null || (frameScope(state, focus.seat, focus.sourceId).dealt ?? 0) > 0) return state;
  return announceAllyLeft(moveCard(state, card.id, { zone: "hand", seat: card.owner ?? card.controller }), card, ctx.cards);
}

/** PickOther: the other card of the running effect (the hero an attack damaged, in the effect that runs after the attack) is the card picked last. */
export function pickOther(state: ScenarioState, focus: Focus): ScenarioState {
  const other = frameScope(state, focus.seat, focus.sourceId).other;
  return other ? withPicked(state, other) : state;
}
