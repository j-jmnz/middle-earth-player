import { updateCard, type ScenarioState } from "../../../src/rules/core/state.ts";
import { moveCard, spawn } from "../../../src/rules/core/zones.ts";
import { stageHead } from "../../../src/rules/families/alep-standalone/siege/areas.ts";
import { moveToStage } from "../../../src/rules/families/alep-standalone/siege/move.ts";
import type { SiegeStage } from "../../../src/rules/families/alep-standalone/siege/types.ts";
import { entry, type Entry } from "../scene-kit.ts";

// Test helper. The four stages of The Siege of Erebor as the Setup leaves them (`Layout.siege`, families/alep-standalone/siege/setup.ts, `buildStages`): the main quest cards 502005 to 502002 in a line from the west, side B up, one staging area and
// one active location each, and Hold the North and Eastern Assault lying in their own area. Stage indexes count from the west: 0 Erebor, 1 Dale, 2 The Riverlands, 3 The Eastern Defenses.

/** The stages of a layout: `at` the stage index of each player (both at Erebor by default); `damage` the damage on a stage's main quest; `staging` the cards (code, or code with tokens) in a stage's staging area; `active` the code of a stage's active
 * location; `gone` the stage indexes that left play; `north` the progress tokens on Hold the North; `assault` the side of Eastern Assault (A by default, B is the Easy side). Hold the North and Eastern Assault lie in play only when `north` or `assault` is given. */
export type SiegeLayout = {
  at?: readonly [number, number];
  damage?: Readonly<Record<number, number>>;
  staging?: Readonly<Record<number, readonly Entry[]>>;
  active?: Readonly<Record<number, string>>;
  gone?: readonly number[];
  north?: number;
  assault?: "A" | "B";
};

const STAGE_NUMBERS = [5, 4, 3, 2] as const;
const codeOf = (num: number): string => String(502000 + num);
const idOfCode = (state: ScenarioState, code: string): string => {
  const found = Object.values(state.cards).find((card) => card.code === code);
  if (!found) throw new Error(`the layout has no card ${code}`);
  return found.id;
};

/** The state with its four stages built from the quest cards the layout spawned (give the layout `stages: ["502002", "502003", "502004", "502005"]`), then the layout's damage, cards, players and the two cards outside the stages. */
export function withSiege(initial: ScenarioState, layout: SiegeLayout): ScenarioState {
  const stages: SiegeStage[] = STAGE_NUMBERS.map((num) => ({ num, quest: null, staging: [], active: null }));
  let state: ScenarioState = { ...initial, separate: true, siege: { stages, at: layout.at ?? [0, 0], easy: layout.assault === "B", chosen: initial.round } };
  for (const [index, num] of STAGE_NUMBERS.entries()) {
    if (layout.gone?.includes(index)) {
      const quest = idOfCode(state, codeOf(num));
      state = moveCard(state, quest, { zone: "victory" });
      state = { ...state, siege: { ...state.siege!, stages: state.siege!.stages.map((stage, at) => (at === index ? { ...stage, gone: true as const } : stage)) } };
      continue;
    }
    const quest = idOfCode(state, codeOf(num));
    state = updateCard(moveCard(state, quest, { zone: "questStage", seat: state.seatCount + index }), quest, { face: "B", progress: 0, damage: layout.damage?.[index] ?? 0 });
  }
  state = { ...state, questStage: null };
  for (const [key, items] of Object.entries(layout.staging ?? {})) {
    for (const item of items) {
      const row = entry(item);
      const spawned = spawn(state, row.code, { zone: "encounterDeck" }, "up");
      state = updateCard(moveToStage(spawned.state, spawned.id, Number(key)), spawned.id, { progress: row.progress, damage: row.damage, resources: row.resources });
    }
  }
  for (const [key, code] of Object.entries(layout.active ?? {})) {
    const spawned = spawn(state, code, { zone: "staging" }, "up");
    state = moveCard(spawned.state, spawned.id, { zone: "activeLocation", seat: stageHead(spawned.state, Number(key)) });
  }
  if (layout.north != null) {
    const north = spawn(state, "502006", { zone: "modeCard" });
    state = updateCard(north.state, north.id, { progress: layout.north });
  }
  if (layout.assault != null) {
    const assault = spawn(state, "502007", { zone: "modeCard" });
    state = updateCard(assault.state, assault.id, { face: layout.assault });
  }
  return state;
}
