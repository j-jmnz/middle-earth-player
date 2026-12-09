import { updateCard } from "../../../src/rules/core/state.ts";
import { spawn } from "../../../src/rules/core/zones.ts";
import type { ScenarioState } from "../../../src/rules/engine/reduce.ts";

// Test helper. The Caves Map of The Glittering Caves as a layout leaves it (`Layout.caves`): the twelve caves spawned in `cavesMap` in the order `cells` names (the codes 304130 to 304141 in order by default), the tokens on them.

/** The caves of a layout: `cells` the codes row by row (4 columns by 3 rows), `at` the cave code of each seat's token, `helm` Helm's cave, `movedThisRound` the seats that have moved this round, `progress` and `damage` by cave code, `clues` the clue card attached facedown to a cave (cave code to clue code). */
export type CavesLayout = { cells?: readonly string[]; at?: readonly (string | null)[]; helm?: string | null; movedThisRound?: readonly number[]; horn?: string | null; progress?: Readonly<Record<string, number>>; damage?: readonly string[]; clues?: Readonly<Record<string, string>> };

export const CAVE_CODES: readonly string[] = Array.from({ length: 12 }, (_, at) => String(304130 + at));

/** The state with the Caves Map laid out as the Setup leaves it. */
export function withCaves(initial: ScenarioState, layout: CavesLayout): ScenarioState {
  let state = initial;
  const ids = new Map<string, string>();
  for (const code of layout.cells ?? CAVE_CODES) {
    const spawned = spawn(state, code, { zone: "cavesMap" }, "A");
    state = spawned.state;
    ids.set(code, spawned.id);
  }
  const idOfCode = (code: string | null | undefined): string | null => (code ? (ids.get(code) ?? null) : null);
  for (const [code, progress] of Object.entries(layout.progress ?? {})) state = updateCard(state, idOfCode(code) ?? "", { progress });
  for (const code of layout.damage ?? []) state = updateCard(state, idOfCode(code) ?? "", { damage: 1 });
  for (const [cave, clue] of Object.entries(layout.clues ?? {})) {
    const host = idOfCode(cave);
    if (host) state = spawn(state, clue, { zone: "under", locationId: host }, "down").state;
  }
  const seats = state.seats.length;
  const at = Array.from({ length: seats }, (_, seat) => idOfCode(layout.at?.[seat] === undefined ? (layout.cells ?? CAVE_CODES)[0] : layout.at[seat]));
  state = { ...state, modifiers: [...state.modifiers, ...(layout.movedThisRound ?? []).map((seat) => ({ instanceId: `seat:${seat}`, sourceId: "table", stat: "movedThisRound" as const, amount: 1, until: "endOfRound" as const }))] };
  return { ...state, caves: { cells: (layout.cells ?? CAVE_CODES).map((code) => idOfCode(code) ?? ""), at, helm: idOfCode(layout.helm === undefined ? (layout.cells ?? CAVE_CODES).at(-1) : layout.helm), horn: idOfCode(layout.horn) } };
}
