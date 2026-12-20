import type { ScenarioState } from "../../../src/rules/core/state.ts";
import { updateCard } from "../../../src/rules/core/state.ts";
import { spawn } from "../../../src/rules/core/zones.ts";
import type { PileZone } from "../../../src/rules/core/piles.ts";
import { STAGE_PILES, type StageNumber } from "../../../src/rules/families/alep-standalone/hobbit/types.ts";

// Test helper. The pieces The Hobbit's Setup and its stages leave on the table (`Layout.hobbit`, families/alep-standalone/hobbit/): the boons earned, the stage piles, the Riddle Deck, the Riddle cards won, the riddle in progress and the tokens on the first hero.

/** `boons` the codes in the boons area; `piles` the codes in the pile of each stage number (2 to 6); `riddleDeck` the codes in the Riddle Deck; `won` the codes in the victory display; `riddle` the riddle in progress; `poison` and `barrels` the tokens on the first hero. */
export type HobbitLayout = {
  boons?: readonly string[];
  piles?: Readonly<Partial<Record<StageNumber, readonly string[]>>>;
  riddleDeck?: readonly string[];
  won?: readonly string[];
  riddle?: { title: string; letters: string };
  poison?: number;
  barrels?: number;
};

/** The state with the layout's pieces, and the `hobbit` record the Setup creates. */
export function withHobbit(initial: ScenarioState, layout: HobbitLayout): ScenarioState {
  let state: ScenarioState = { ...initial, hobbit: { riddled: [], poison: {}, barrels: {}, ...(layout.riddle ? { riddle: layout.riddle } : {}) } };
  const put = (code: string, zone: PileZone | "boonsArea" | "victory", face: "up" | "down"): void => {
    const spawned = spawn(state, code, { zone }, face);
    state = spawned.state;
  };
  for (const code of layout.boons ?? []) put(code, "boonsArea", "up");
  for (const [stage, codes] of Object.entries(layout.piles ?? {})) for (const code of codes ?? []) put(code, STAGE_PILES[Number(stage) as StageNumber], "up");
  for (const code of layout.riddleDeck ?? []) put(code, "riddleDeck", "down");
  for (const code of layout.won ?? []) put(code, "victory", "up");
  const hero = state.seats[0]?.heroes[0];
  if (hero && (layout.poison || layout.barrels)) state = { ...state, hobbit: { ...state.hobbit!, poison: layout.poison ? { [hero]: layout.poison } : {}, barrels: layout.barrels ? { [hero]: layout.barrels } : {} } };
  return updateAll(state);
}

const updateAll = (state: ScenarioState): ScenarioState => {
  let next = state;
  for (const card of Object.values(state.cards)) if (card.zone === "boonsArea") next = updateCard(next, card.id, { controller: null });
  return next;
};
