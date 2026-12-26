// Where a round rose inside one reduce (docs/architecture.md, Screens). The reduce that ends a round also starts the next one, and its steps alone do not say which round each belongs to: the
// machine notes the length of the step list and the table as it raises the round, against the list itself, so no step, state or step log holds anything new.
import type { EngineStep } from "../core/intents.ts";
import type { ScenarioState } from "../core/state-types.ts";

/** `at`: how many steps came before the round rose. `table`: the table the old round left, with the new round's number. */
export type Rise = { at: number; table: ScenarioState };

const rises = new WeakMap<readonly EngineStep[], Rise>();

/** Notes that the round rose to `table` with the first `at` steps of this reduce behind it. */
export function noteRise(steps: readonly EngineStep[], table: ScenarioState, at: number = steps.length): void {
  rises.set(steps, { at, table });
}

/** Where the round rose in the list a reduce returned, or null when it did not rise (or the list is not the one the reduce returned). */
export const riseOf = (steps: readonly EngineStep[]): Rise | null => rises.get(steps) ?? null;
