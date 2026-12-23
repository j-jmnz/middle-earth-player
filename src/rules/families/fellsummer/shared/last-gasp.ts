// Rules: alep.last-gasp, rr.forced, rr.encounter-deck (data/rules/entries.json); ledger lines 307040:A:2 and the Last Gasp lines of the Wolf-cult enemies (docs/scenarios/fell-summer.md).
// A Last Gasp is a Forced record with the trigger `lastGasp`: it hears the enemy's destruction on its own (families/play/hooks.ts triggerHears), and the verbs here make it resolve while the enemy stays where it is. The player engaged with that enemy
// resolves it, else the first player.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { compareIds } from "../../../core/compare.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import type { CardInstance, GameEvent, ScenarioState } from "../../../core/state.ts";
import { inPlay, updateCard } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { frameScope, refCard, resolveAmount } from "../../../interpret/amounts.ts";
import { holds } from "../../../interpret/conditions.ts";
import type { Focus } from "../../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { pickCandidates } from "../../../interpret/pick.ts";
import { reshuffleDiscard } from "../../../interpret/verbs.ts";
import { askTarget } from "../../../windows/choices.ts";
import { effectsOf, hears } from "../../../windows/listen.ts";
import { type Found, pushFound } from "../../../windows/triggers.ts";
import { effectsOfCard } from "../../misc/text.ts";
import { noteTaken } from "../../wilderland/dolguldur.ts";

/** The seat that resolves a Last Gasp heard at an enemy's destruction: the engaged player the event names, or the first player for an enemy that lay in the staging area or has no seat. */
export function lastGaspSeat(state: ScenarioState, event: GameEvent): number {
  return event.fromStaging ? state.firstPlayer : (event.seat ?? state.firstPlayer);
}

const engagedSeat = (state: ScenarioState, id: string): number | null => {
  const seat = state.seats.findIndex((one) => !one.eliminated && one.engaged.includes(id));
  return seat < 0 ? null : seat;
};

/** The Last Gasp records that hear `id` destroyed, on the cards in play and on the card itself (a discarded card has only its own), with the cards that bear them; the oldest card first. */
export function lastGaspsOf(state: ScenarioState, id: string, seat: number, ctx: ReduceContext): { found: Found[]; event: GameEvent } {
  const event: GameEvent = { trigger: "enemyDestroyed", seat, subject: id };
  const target = state.cards[id];
  if (!target) return { found: [], event };
  const bearers: CardInstance[] = inPlay(target.zone) ? Object.values(state.cards).filter((card) => card.id === id || inPlay(card.zone)) : [target];
  const found: Found[] = [];
  for (const instance of bearers) {
    for (const effect of effectsOfCard(state, ctx, instance)) {
      if (effect.timing !== "forced" || effect.trigger !== "lastGasp" || !hears(state, effect, instance, event, ctx)) continue;
      const scope = { actor: seat, sourceId: instance.id, returned: 0, eventSeat: seat, subject: id };
      if (effect.condition && !holds(state, effect.condition, scope, ctx)) continue;
      found.push({ effect, instance });
    }
  }
  return { found: found.sort((left, right) => left.instance.enteredPlay - right.instance.enteredPlay || compareIds(left.instance.id, right.instance.id)), event };
}

/** Resolves the Last Gasp of each of the cards, the first card first, each by its own player. Notes `lastGasp` on the running effect when any was triggered, before the effects go on top of it. */
function trigger(state: ScenarioState, ids: readonly string[], seatOf: (id: string) => number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const all = ids.map((id) => lastGaspsOf(state, id, seatOf(id), ctx)).filter((one) => one.found.length > 0);
  if (all.length === 0) return state;
  // Frames resolve last pushed first, so the last card goes down first.
  return all.reverse().reduce((next, one) => pushFound(next, one.found, one.event, ctx, steps), noteTaken(state, "lastGasp"));
}

/** TriggerLastGasp: the card `of` names, each enemy in play that matches `each`, or (neither) the card picked for DiscardForLastGasp. */
export function triggerLastGasp(state: ScenarioState, instruction: InstructionOf<"TriggerLastGasp">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const scope = frameScope(state, focus.seat, focus.sourceId);
  const named = instruction.of ? refCard(state, instruction.of, scope) : (focus.chosen ?? null);
  const ids = instruction.each ? pickCandidates(state, instruction.each, focus.seat, scope.picked ?? [], focus.sourceId, ctx, undefined, undefined, true) : named ? [named] : [];
  return trigger(state, ids, (id) => (instruction.by === "actor" ? focus.seat : (engagedSeat(state, id) ?? state.firstPlayer)), ctx, steps);
}

/** Whether the card prints a Last Gasp of its own. */
function hasLastGasp(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  const card = state.cards[id];
  return card != null && printedOf(ctx.cards, card.code).type === "enemy" && effectsOf(ctx, card.code).some((effect) => effect.trigger === "lastGasp" && effect.subject === "self");
}

/** DiscardForLastGasp: the top cards of the encounter deck are discarded; the acting player resolves the Last Gasp of one of those that print one (307040:A:2). */
export function discardForLastGasp(state: ScenarioState, instruction: InstructionOf<"DiscardForLastGasp">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const count = resolveAmount(state, instruction.count, frameScope(state, focus.seat, focus.sourceId), ctx);
  const discarded: string[] = [];
  let next = state;
  for (let index = 0; index < count; index += 1) {
    next = reshuffleDiscard(next, steps, "rr.running-out-of-cards");
    const top = next.encounterDeck[0];
    // The deck ran out and the discard pile holds only what this effect discarded: nothing more is discarded.
    if (!top || discarded.includes(top)) break;
    next = updateCard(moveCard(next, top, { zone: "encounterDiscard" }), top, { face: "up", controller: null });
    discarded.push(top);
  }
  const options = discarded.filter((id) => hasLastGasp(next, id, ctx));
  const only = options.length === 1 ? options[0] : undefined;
  if (only) return trigger(next, [only], () => focus.seat, ctx, steps);
  if (options.length === 0) return next;
  return askTarget(next, { instruction: { verb: "TriggerLastGasp", by: "actor" }, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
}
