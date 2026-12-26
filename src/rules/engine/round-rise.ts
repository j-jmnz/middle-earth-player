// Where a round rose inside one reduce (docs/architecture.md, Screens). The reduce that ends a round also starts the next one, and its steps alone do not say which round each belongs to: the
// machine notes the length of the step list as it raises the round, against the list itself, so no step, state or step log holds anything new.
import type { EngineStep } from "../core/intents.ts";

const rises = new WeakMap<readonly EngineStep[], number>();

/** Notes that the round rose with the first `at` steps of this reduce behind it. */
export function noteRise(steps: readonly EngineStep[], at: number = steps.length): void {
  rises.set(steps, at);
}

/** How many steps of the list a reduce returned came before the round rose, or null when it did not rise (or the list is not the one the reduce returned). */
export const riseOf = (steps: readonly EngineStep[]): number | null => rises.get(steps) ?? null;
