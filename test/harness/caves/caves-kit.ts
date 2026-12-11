import type { Effect, Instruction } from "../../../src/catalog/boundary.ts";
import type { EngineStep } from "../../../src/rules/core/intents.ts";
import { settle } from "../../../src/rules/engine/machine.ts";
import type { ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";
import { pushCardEffects } from "../../../src/rules/interpret/effect-frames.ts";

import { idOf, send, tableFromLayout } from "../scene-kit.ts";

// Test helper. The scenes of The Glittering Caves: a table with the Caves Map laid out (`Layout.caves`) and a record's instructions run in a frame, so a question they open (askTarget) has a frame to wait in.

export type CavesTable = { state: ScenarioState; ctx: ReduceContext; cards: ReduceContext["cards"] };

/** A table of the scenario with the caves laid out and the window cleared. `layout` is the Layout of the scene kit (the caves in `caves`). */
export function openCaves(layout: Record<string, unknown> = {}, options: { extra?: readonly string[] } = {}): CavesTable {
  const made = tableFromLayout("the-glittering-caves", { stage: "304142", caves: {}, ...layout } as never, options);
  return { state: { ...made.state, window: null, mode: "stopped" }, ctx: made.ctx, cards: made.cards };
}

/** The instructions run as a Forced record of the card `code` (the first quest card by default) for `seat`, the table settled; the state is the one at the first question, if any. */
export function runRecord(table: CavesTable, instructions: readonly Instruction[], options: { seat?: number; code?: string; effect?: Partial<Effect>; state?: ScenarioState; steps?: EngineStep[] } = {}): ScenarioState {
  const state = options.state ?? table.state;
  const code = options.code ?? "304142";
  const effect = { id: `${code}:test:1`, cardCode: code, lines: [`${code}:A:1`], timing: "forced", instructions, ...options.effect } as Effect;
  const steps = options.steps ?? [];
  const pushed = pushCardEffects(state, "forced", idOf(state, code), options.seat ?? state.firstPlayer, false, [effect], table.ctx, steps);
  return settle({ ...pushed, window: null, mode: "stopped" }, table.ctx, steps);
}

/** Answers the open question with the option, and returns the state after the table settles. */
export function choose(table: CavesTable, state: ScenarioState, optionId: string): ScenarioState {
  return send({ state, steps: [] }, { type: "Choose", optionId }, table.ctx).state;
}

/** The options of the open question, none when no question is open. */
export function optionsOf(state: ScenarioState): readonly string[] {
  return state.window?.kind === "choose" ? state.window.options : [];
}

/** `runRecord`, then the first option of each question left open (the first player's pick of a step of Helm's), up to 3. */
export function runRecordSettled(table: CavesTable, instructions: readonly Instruction[], options: Parameters<typeof runRecord>[2] = {}): ScenarioState {
  let state = runRecord(table, instructions, options);
  for (let turn = 0; turn < 3; turn += 1) {
    const [first] = optionsOf(state);
    if (first == null) break;
    state = choose(table, state, first);
  }
  return state;
}
