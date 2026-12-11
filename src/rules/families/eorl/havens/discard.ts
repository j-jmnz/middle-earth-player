// Rules: rr.discard-pile-and-victory-display (data/rules/entries.json); ledger line 304107:A:2.
// The order of a discard pile, which an ability may change (Wandering Spirit moves itself up or down by 1 or 2 cards, then looks at the cards next to it). The top card is the last of `Seat.discard`.
import type { Instruction, PickSpec } from "../../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { withSeat } from "../../../core/state.ts";
import type { Focus } from "../../index.ts";

/** The seat whose discard pile holds the card, and the card's place in it (0 the bottom). */
function placeOf(state: ScenarioState, id: string | null | undefined): { seat: number; at: number } | null {
  if (!id) return null;
  for (const [seat, held] of state.seats.entries()) {
    const at = held.discard.indexOf(id);
    if (at >= 0) return { seat, at };
  }
  return null;
}

/** The condition `discardShift`: the card lies in a discard pile and `steps` cards up (positive) or down (negative) is a place in it. */
export function canShift(state: ScenarioState, id: string | null | undefined, steps: number): boolean {
  const place = placeOf(state, id);
  const length = place ? (state.seats[place.seat]?.discard.length ?? 0) : 0;
  return place != null && place.at + steps >= 0 && place.at + steps < length;
}

/** `ShiftInDiscard`: the source card moves `steps` cards up or down its pile; the cards it passes keep their order. A move past an end is not made. */
export function shiftInDiscard(state: ScenarioState, instruction: Extract<Instruction, { verb: "ShiftInDiscard" }>, focus: Focus): ScenarioState {
  if (!canShift(state, focus.sourceId, instruction.steps)) return state;
  const place = placeOf(state, focus.sourceId);
  const seat = place ? state.seats[place.seat] : undefined;
  if (!place || !seat || !focus.sourceId) return state;
  const rest = seat.discard.filter((id) => id !== focus.sourceId);
  return withSeat(state, place.seat, { ...seat, discard: [...rest.slice(0, place.at + instruction.steps), focus.sourceId, ...rest.slice(place.at + instruction.steps)] });
}

/** The pick filter `nextToSource`: the card lies in the same discard pile as the source, in the place right above or right below it. */
export function nextToSource(state: ScenarioState, id: string, spec: PickSpec, sourceId: string | null | undefined): boolean {
  if (spec.nextToSource !== true) return true;
  const mine = placeOf(state, id);
  const source = placeOf(state, sourceId);
  return mine != null && source != null && mine.seat === source.seat && Math.abs(mine.at - source.at) === 1;
}
