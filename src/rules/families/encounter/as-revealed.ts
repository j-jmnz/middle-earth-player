// Rules: rr.staging, rr.surge, rr.doomed-x, rr.when-revealed (data/rules/entries.json); ledger lines 01006:A:1, 08031:A:2, 131018:A:2.
// "Deal 1 damage to each enemy as it is revealed" (Thalin), "place 1 progress on the first location revealed" (Warden of Arnor): the effect resolves at the first opportunity, before the card's keywords and When Revealed effects and before
// any Response to it (rulings 2.49, 3.079, 3.188 and 3.368 of data/rulings). A card that dies or is explored there resolves none of them (core/destroy.ts marks its reveal, defeated-reveal.ts). The reveal waits at its first step meanwhile.
import type { EngineStep } from "../../core/intents.ts";
import type { Frame, GameEvent, ScenarioState } from "../../core/state.ts";
import { syncConstants } from "../../interpret/constants.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { fireTriggered } from "../../windows/triggers.ts";
import { patchTop, topFrame } from "../../windows/windows.ts";

/** Whether the card of this reveal was destroyed or explored before its Surge resolved. */
export const defeatedAsRevealed = (frame: Frame): boolean => frame.data.kind === "reveal" && frame.data.defeated === true;

/** The event "a card was revealed", with how it was revealed. */
export function revealedEvent(frame: Frame): GameEvent {
  const data = frame.data.kind === "reveal" ? frame.data : null;
  return {
    trigger: "revealed",
    seat: frame.seat,
    ...(frame.cardId ? { cardId: frame.cardId } : {}),
    ...(data?.fromDeck ? { fromDeck: true } : {}),
    ...(data?.fromDiscard ? { fromDiscard: true as const } : {}),
    ...(data?.effectCanceled ? { revealCanceled: true as const } : {}),
  };
}

/** The effects that act on the card as it is revealed go on the stack over its reveal, which goes on from there; null when no card in play has one for it. */
export function actAsRevealed(state: ScenarioState, id: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  const frame = topFrame(state);
  if (frame?.data.kind !== "reveal" || frame.cardId !== id) return null;
  const waiting = patchTop(state, { data: { ...frame.data, acted: true } });
  const acting = fireTriggered(waiting, revealedEvent(frame), ctx, steps);
  if (acting !== waiting) return syncConstants(acting, ctx);
  // The first location of the round is announced as an event (reveal.ts, firstLocation), heard before the reveal goes on. So is the damage Expecting Mischief just dealt when a card can answer it: the enemy is destroyed only then.
  return state.pendingEvents?.some((event) => (event.trigger === "firstLocationRevealed" || event.trigger === "damageDealt") && event.subject === id) ? waiting : null;
}
