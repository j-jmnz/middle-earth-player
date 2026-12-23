// Rules: rr.shadow-effects, rr.step-6-2, faq.additional-attacks, rr.guarded, rr.in-play-and-out-of-play, rr.ownership-and-control (data/rules/entries.json); ledger lines 307026:A:1, 307032:A:1, 307036:A:1, 307047:A:2 and their twins
// (docs/scenarios/fell-summer.md, Shared encounter sets). The verbs, condition and pick filter of the shared sets' cards.
import { engagedAs } from "../../../core/engaged.ts";
import type { Condition, InstructionOf, PickSpec } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import { updateCard, type ScenarioState } from "../../../core/state.ts";
import { attachTo, moveCard, shadowCards } from "../../../core/zones.ts";
import { frameScope, resolveAmount } from "../../../interpret/amounts.ts";
import type { Focus } from "../../../interpret/family-manifest.ts";
import type { PickContext } from "../../../interpret/pick.ts";
import type { Scope } from "../../../interpret/conditions.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { markPicked } from "../../play/refs.ts";
import { startReveal } from "../../../windows/frames.ts";

const HELD = "sharedHeldShadow";
const GUARD = "sharedFacedownGuard";

const costOf = (state: ScenarioState, id: string, ctx: ReduceContext): number => printedOf(ctx.cards, state.cards[id]?.code ?? "").cost ?? 0;

/** KeepForShadow (307032:A:1): the explored location goes facedown to the first player's play area and waits to be dealt to an enemy that attacks them. */
export function keepForShadow(state: ScenarioState, focus: Focus): ScenarioState {
  const id = focus.sourceId;
  if (!id || !state.cards[id]) return state;
  const moved = updateCard(moveCard(state, id, { zone: "play", seat: state.firstPlayer }), id, { face: "down", damage: 0, progress: 0, resources: 0 });
  return { ...moved, modifiers: [...moved.modifiers, { instanceId: id, sourceId: id, stat: HELD, amount: 1, until: "endOfGame" }] };
}

/** When an enemy attacks a player who keeps such cards, each is dealt to it as one more shadow card, facedown (the settle sweep; the attack's shadow cards resolve after the defense window). */
export function dealHeldShadows(state: ScenarioState): ScenarioState {
  const attack = state.pendingAttack;
  if (!attack || state.modifiers.every((one) => one.stat !== HELD)) return state;
  const held = state.modifiers.filter((one) => one.stat === HELD && state.cards[one.instanceId]?.zone === "play" && state.cards[one.instanceId]?.controller === attack.seat);
  if (held.length === 0) return state;
  const dealt = held.reduce((next, one) => updateCard(moveCard(next, one.instanceId, { zone: "shadow", enemyId: attack.enemyId }), one.instanceId, { face: "down", controller: null }), state);
  const ids = new Set(held.map((one) => one.instanceId));
  return { ...dealt, modifiers: dealt.modifiers.filter((one) => !(one.stat === HELD && ids.has(one.instanceId))) };
}

/** The first of the enemy's shadow cards of the card type (`location`, `enemy`, `treachery`), or undefined. */
function shadowOfType(state: ScenarioState, enemyId: string | null, type: string, ctx: ReduceContext): string | undefined {
  return shadowCards(enemyId ? state.cards[enemyId] : undefined).find((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").type === type);
}

/** PickShadowOf: the source enemy's shadow card of the type becomes the picked card ("reveal that location", 307036:A:1); the empty pick when it has none. */
export function pickShadowOf(state: ScenarioState, instruction: InstructionOf<"PickShadowOf">, focus: Focus, ctx: ReduceContext): ScenarioState {
  return markPicked(state, shadowOfType(state, focus.sourceId, instruction.cardType, ctx) ?? "");
}

/** The `fell` condition `sharedShadowType` (`name` is the card type): the source enemy has a shadow card of it. */
export function shadowTypeHolds(state: ScenarioState, condition: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  if (condition.kind !== "fell" || condition.is !== "sharedShadowType") return null;
  return shadowOfType(state, scope.sourceId ?? null, condition.name ?? "", ctx) !== undefined;
}

/** The `fell` pick filters of the shared sets. `sharedMatchingDiscarded` (307042:A:1): a card whose printed cost equals that of the card the effect discarded from the deck (its picked card; none with an empty deck, and no printed cost matches nothing). `sharedEngagedWithDefender` (307043:A:1, rr.defending-player): an enemy engaged with the player the source is attacking; none while it is not attacking. */
export function sharedPick(state: ScenarioState, id: string, spec: PickSpec, at: PickContext, ctx: ReduceContext): boolean {
  if (spec.fell === "sharedEngagedWithDefender") {
    const attack = state.pendingAttack;
    return attack != null && attack.enemyId === at.sourceId && engagedAs(state, id, "you", attack.seat);
  }
  if (spec.fell !== "sharedMatchingDiscarded") return true;
  const discarded = state.cards[at.picked?.at(-1) ?? ""];
  const cost = printedOf(ctx.cards, state.cards[id]?.code ?? "").cost;
  return discarded != null && cost != null && printedOf(ctx.cards, discarded.code).cost === cost;
}

const hasCost = (state: ScenarioState, id: string, ctx: ReduceContext): boolean => printedOf(ctx.cards, state.cards[id]?.code ?? "").cost != null;

/** The first player's cards in play with a printed cost, attachments of theirs included. */
function costedCards(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  return Object.values(state.cards)
    .filter((card) => card.controller === seat && (card.zone === "play" || card.zone === "attached") && card.face !== "down" && hasCost(state, card.id, ctx))
    .map((card) => card.id);
}

/** DiscardCostAtLeast (307026:A:1): the first player discards cards they control with a printed cost, one at a time, until their total cost is at least the amount; with less than that in all, every one of them. */
export function discardCostAtLeast(state: ScenarioState, instruction: InstructionOf<"DiscardCostAtLeast">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seat = state.firstPlayer;
  const need = instruction.paid != null ? instruction.paid : resolveAmount(state, instruction.amount, frameScope(state, seat, focus.sourceId), ctx);
  if (need <= 0) return state;
  const options = costedCards(state, seat, ctx);
  if (options.length === 0) return state;
  const total = options.reduce((sum, id) => sum + costOf(state, id, ctx), 0);
  const chosen = focus.chosen && options.includes(focus.chosen) ? focus.chosen : undefined;
  if (!chosen && total > need && options.length > 1) return askTarget(state, { instruction: { ...instruction, paid: need }, seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  const gone = total <= need ? options : [chosen ?? (options[0] as string)];
  const paid = gone.reduce((sum, id) => sum + costOf(state, id, ctx), 0);
  const next = gone.reduce((current, id) => (current.cards[id] ? moveCard(current, id, { zone: "discard", seat: current.cards[id]?.owner ?? seat }) : current), state);
  return total <= need || paid >= need ? next : discardCostAtLeast(next, { ...instruction, paid: need - paid }, { ...focus, chosen: undefined }, ctx, steps);
}

/** GuardFacedown (307047:A:2): the picked location goes facedown under the source enemy. */
export function guardFacedown(state: ScenarioState, focus: Focus, picked: string | null): ScenarioState {
  const host = focus.sourceId;
  if (!host || !picked || !state.cards[picked] || !state.cards[host]) return state;
  const attached = updateCard(attachTo(moveCard(state, picked, { zone: "attached" }), picked, host), picked, { face: "down", controller: null });
  // The mark names both cards under keys that are no card, so that neither card's leaving play drops it.
  return { ...attached, modifiers: [...attached.modifiers, { instanceId: host, sourceId: host, stat: "leavingAnnounced", amount: 1, until: "whileSourceInPlay" }, { instanceId: `${GUARD}:${picked}`, sourceId: `${GUARD}:${host}`, stat: GUARD, amount: 1, until: "endOfGame" }] };
}

/** RevealFacedownGuard: the source has left play, so the location it held facedown is revealed by the first player, wherever it went. */
export function revealFacedownGuard(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const held = state.modifiers.find((one) => one.stat === GUARD && one.sourceId === `${GUARD}:${focus.sourceId}`);
  const id = held?.instanceId.slice(GUARD.length + 1);
  if (!held || !id || !state.cards[id]) return state;
  const next = { ...state, modifiers: state.modifiers.filter((one) => one !== held) };
  return startReveal(updateCard(next, id, { face: "up" }), state.firstPlayer, ctx, steps, id);
}
