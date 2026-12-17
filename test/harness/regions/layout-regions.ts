import type { Instruction } from "../../../src/catalog/boundary.ts";
import { updateCard } from "../../../src/rules/core/state.ts";
import { spawn } from "../../../src/rules/core/zones.ts";
import type { ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";
import { assembleMap, dealRegions } from "../../../src/rules/families/alep-standalone/regions/setup.ts";

// Test helper. The Middle-earth Map of The Nine are Abroad as its Setup leaves it (`Layout.regions`): the ten Region cards set aside, dealt and assembled, the group's mark on one of them, the tokens on the regions and the cards lying on a region.

/** The map of a layout: `current` the code of the region the mark lies on; `easy` the game plays on Easy; `tokens` the resource tokens by region code; `at` the region code each staging card (by its code) lies on; `between` the two region codes a card lies between; `nazgul` the codes of the Nazgûl enemies stage 1B placed, in order. */
export type RegionsLayout = { current: string; easy?: true; tokens?: Readonly<Record<string, number>>; at?: Readonly<Record<string, string>>; between?: Readonly<Record<string, readonly [string, string]>>; nazgul?: readonly string[] };

const REGION_CODES: readonly string[] = Array.from({ length: 10 }, (_, at) => String(501001 + at));
const idByCode = (state: ScenarioState, code: string): string => {
  const found = Object.values(state.cards).find((card) => card.code === code);
  if (!found) throw new Error(`no card ${code}`);
  return found.id;
};

/** The state with the ten regions spawned set aside, dealt and assembled, then the layout's mark, tokens and places. The cards the `at` and `between` lists name are placed already (call it after the layout's own cards). */
export function withRegions(initial: ScenarioState, layout: RegionsLayout, ctx: ReduceContext): ScenarioState {
  let state = initial;
  for (const code of REGION_CODES) state = spawn(state, code, { zone: "setAside" }, "up").state;
  const setup: Instruction[] = REGION_CODES.map((code) => ({ verb: "SetAside", code }));
  state = assembleMap(dealRegions(state, setup, layout.easy ? "Easy" : "Normal", ctx));
  const regions = state.regions;
  if (!regions) return state;
  for (const [region, tokens] of Object.entries(layout.tokens ?? {})) state = updateCard(state, idByCode(state, region), { resources: tokens });
  const at = Object.fromEntries(Object.entries(layout.at ?? {}).map(([card, region]) => [idByCode(state, card), idByCode(state, region)]));
  const between = Object.fromEntries(Object.entries(layout.between ?? {}).map(([card, pair]) => [idByCode(state, card), [idByCode(state, pair[0]), idByCode(state, pair[1])] as const]));
  return { ...state, regions: { ...regions, current: idByCode(state, layout.current), at, between, nazgul: (layout.nazgul ?? []).map((code) => idByCode(state, code)) } };
}
