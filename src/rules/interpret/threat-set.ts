// Rules: rr.threat-threat-dial (data/rules/entries.json). A card that sets a threat dial to a number ("Set your threat to 45", 10124:A:2) moves it with no step, since a step says how much a dial was raised or
// lowered. What it set is noted against the step list of the reduce, as the round's rise is (engine/step-notes.ts), so the Log can say it and no step, state or step log holds anything new.
import type { Cause } from "../core/cause.ts";
import { withThreat } from "../core/state.ts";
import type { ScenarioState } from "../core/state-types.ts";

/** `at`: how many steps came before it. */
export type ThreatSet = { at: number; seat: number; was: number; now: number; cause: Cause };

const sets = new WeakMap<readonly object[], ThreatSet[]>();

/** The seat's dial set to `now`, noted when that moved it. */
export function setThreat(state: ScenarioState, seat: number, now: number, steps: readonly object[], cause: Cause): ScenarioState {
  const was = state.seats[seat]?.threat ?? now;
  if (was !== now) sets.set(steps, [...(sets.get(steps) ?? []), { at: steps.length, seat, was, now, cause }]);
  return withThreat(state, seat, now);
}

/** The dials set in the reduce that returned `steps`, in order. */
export const threatSetsOf = (steps: readonly object[]): readonly ThreatSet[] => sets.get(steps) ?? [];
