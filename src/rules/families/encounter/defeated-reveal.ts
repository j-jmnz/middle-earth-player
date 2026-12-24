// Rules: rr.surge, rr.staging, rr.destroy, rr.explored (data/rules/entries.json); ledger lines 01006:A:1, 08031:A:2, 04078:A:1.
// A card destroyed or explored while it is being revealed has left play before its Surge would resolve, so that Surge is lost (rulings 3.188 and 3.368 of data/rulings, docs/brief.md, Core round). core/destroy.ts marks its
// reveal frame here, and the surge step (windows/frames.ts) reads the mark. A card discarded by its own text is neither destroyed nor explored and keeps its Surge ("gains surge. Discard this card", 501018:A:1).
import type { ScenarioState } from "../../core/state.ts";

/** Marks the open reveal of `id`, a card just destroyed or explored, when its Surge has not resolved yet. */
export function noteDefeatedReveal(state: ScenarioState, id: string): ScenarioState {
  const at = state.stack.findLastIndex((frame) => frame.cardId === id && frame.data.kind === "reveal" && frame.step <= 5);
  const frame = state.stack[at];
  if (frame?.data.kind !== "reveal") return state;
  // A Response to "after an enemy is added to the staging area" (Fresh Tracks) comes after the Surge under the rules, though the engine offers it before: the Surge stands (ruling 3.087).
  if (state.stack.slice(at + 1).some(({ data }) => data.kind === "responses" && data.event.trigger === "addedToStaging" && data.event.cardId === id)) return state;
  const marked = { ...frame, data: { ...frame.data, defeated: true as const } };
  return { ...state, stack: state.stack.map((open, index) => (index === at ? marked : open)) };
}
