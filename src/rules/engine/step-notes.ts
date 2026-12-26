// What a reduce's step list does not say of itself (docs/architecture.md, Screens): where the round rose, since the reduce that ends a round also starts the next one, and the phase and the
// attack each step belongs to. The machine notes them against the list itself as it runs, so no step, state or step log holds anything new.
// The notes are made here because a reduce returns only the last state: the ones between its steps, which know the phase and the attack, are gone when the table reads the list.
import type { EngineStep } from "../core/intents.ts";
import type { Phase } from "../core/mode-types.ts";
import type { ScenarioState } from "../core/state-types.ts";
import type { ReduceContext } from "../interpret/interpret.ts";
import { effectById } from "../windows/listen.ts";

export { threatSetsOf, type ThreatSet } from "../interpret/threat-set.ts";

/** `at`: how many steps came before the round rose. `table`: the table the old round left, with the new round's number. */
export type Rise = { at: number; table: ScenarioState };

/** From the step `at` on: the phase the steps belong to, and whether an attack was being resolved (`pendingAttack`). An `attack` step begins one by itself. */
export type StepPlace = { at: number; phase: Phase; fighting: boolean };

const rises = new WeakMap<readonly EngineStep[], Rise>();
const places = new WeakMap<readonly EngineStep[], StepPlace[]>();

/** Notes that the round rose to `table` with the first `at` steps of this reduce behind it. */
export function noteRise(steps: readonly EngineStep[], table: ScenarioState, at: number = steps.length): void {
  rises.set(steps, { at, table });
}

/** Where the round rose in the list a reduce returned, or null when it did not rise (or the list is not the one the reduce returned). */
export const riseOf = (steps: readonly EngineStep[]): Rise | null => rises.get(steps) ?? null;

const ORDER: readonly Phase[] = ["Beginning of round", "Resource", "Planning", "Quest", "Travel", "Encounter", "Combat", "Refresh", "End of round"];

// The phase whose end an effect names in its condition ("At the end of the quest phase"), or null for one that hears the end of any phase.
function endNamed(condition: unknown): Phase | null {
  if (typeof condition !== "object" || condition == null) return null;
  if ("kind" in condition && "is" in condition && (condition.kind === "phase" || condition.kind === "phaseEnded")) return ORDER.find((phase) => phase === condition.is) ?? null;
  for (const part of Object.values(condition)) {
    const named = endNamed(part);
    if (named) return named;
  }
  return null;
}

/** The phase the engine's next step belongs to. The state moves to the next phase before what ends the last one resolves (windows/triggers.ts, crossBoundary), and that is the last one's. */
export function phaseAt(state: ScenarioState, ctx: ReduceContext): Phase {
  if (state.phase !== state.boundaryPhase) return state.boundaryPhase;
  // The table reads "Beginning of round" before the round has risen (machine.ts, beginRound): what is still open then is the end of the last round.
  if (state.mode === "beginRound" && state.round > 0) return "End of round";
  for (const { data } of state.stack) {
    if ((data.kind === "event" || data.kind === "responses") && data.event.trigger === "endOfPhase") return (data.event.phase as Phase | undefined) ?? state.phase;
    const effect = data.kind === "effect" ? effectById(ctx, data.effectId) : null;
    if (effect?.trigger === "endOfPhase") return endNamed(effect.condition) ?? ORDER[ORDER.indexOf(state.phase) - 1] ?? state.phase;
  }
  return state.phase;
}

/** Notes where the round engine stands as it takes its next step, with the steps of this reduce so far behind it. A place that starts where the last one did replaces it, so a phase with no step leaves none. */
export function notePlace(steps: readonly EngineStep[], state: ScenarioState, ctx: ReduceContext): void {
  const noted = places.get(steps);
  const place: StepPlace = { at: steps.length, phase: phaseAt(state, ctx), fighting: state.pendingAttack != null };
  if (!noted) places.set(steps, [place]);
  else if (noted.at(-1)?.at === place.at) noted[noted.length - 1] = place;
  else noted.push(place);
}

/** The places of the list a reduce returned, in order. None for a list no reduce returned. */
export const placesOf = (steps: readonly EngineStep[]): readonly StepPlace[] => places.get(steps) ?? [];
