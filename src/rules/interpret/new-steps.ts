// The steps a settle hook has not looked at yet. A settle hook (a family's `settle` step) runs many times for one intent, always with the one step list the intent grows; each hook keeps its own cursor on that list.
import type { EngineStep } from "../core/intents.ts";

const NONE: readonly EngineStep[] = [];

/**
 * A reader of the new steps, with a cursor of its own: each call returns the steps pushed since this reader last saw the list (all of them the first time), as a copy (a caller may push steps while it reads them), and the shared empty list, with no copy, when there are none. The list is the key because it is the one thing every settle of an intent shares and no state
 * carries: a state is rebuilt at each step, while the list only grows within the reduce, so the count belongs to it (a new reduce starts a new list and counts from none; a list the caller drops takes its count with it, as a WeakMap holds nothing for it).
 */
export function stepCursor(): (steps: EngineStep[]) => readonly EngineStep[] {
  const seen = new WeakMap<object, number>();
  return (steps) => {
    const from = Math.min(seen.get(steps) ?? 0, steps.length);
    seen.set(steps, steps.length);
    return from === steps.length ? NONE : steps.slice(from);
  };
}
