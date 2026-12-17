// Rules: alep.middle-earth-map, alep.faq-the-nine-are-abroad-region-tie (data/rules/entries.json); ledger line 501011:A:1. The Setup of the Middle-earth Map: the Region cards dealt set aside become the map (AssembleMap) and the first player marks the region that shares a Trait with the
// most heroes (PlaceStartRegion). `dealRegions` is the one call the deal makes: it notes the difficulty for a game whose Setup sets Region cards aside and does nothing for any other.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { Difficulty } from "../../../../catalog/scenario-data.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { traitsOf } from "../../misc/traits.ts";
import { askTarget } from "../../../windows/choices.ts";
import type { Focus } from "../../index.ts";
import { allRegions, GRID_CODES } from "./map.ts";
import type { RegionState } from "./types.ts";

const EMPTY: Omit<RegionState, "easy"> = { cells: [], current: null, at: {}, beside: {}, between: {}, aside: [], nazgul: [] };

/** The deal's note for a game whose Setup sets Region cards aside: the map exists, empty, with the difficulty (Easy: the move costs 1 progress, alep.modes-the-nine-are-abroad). A game that sets none aside is left as it is. */
export function dealRegions(state: ScenarioState, setup: readonly Instruction[], difficulty: Difficulty | undefined, ctx: ReduceContext): ScenarioState {
  const dealt = setup.some((instruction) => instruction.verb === "SetAside" && printedOf(ctx.cards, instruction.code).type === "region");
  return dealt ? { ...state, regions: { ...EMPTY, easy: difficulty === "Easy" } } : state;
}

/** AssembleMap: the ten Region cards go to the map, faceup, in the order of the grid; the group's mark waits for PlaceStartRegion. */
export function assembleMap(state: ScenarioState): ScenarioState {
  const regions = state.regions;
  if (!regions || regions.cells.length > 0) return state;
  let next = state;
  const cells = GRID_CODES.map((code) => (code == null ? null : (Object.values(state.cards).find((card) => card.code === code && card.zone === "setAside")?.id ?? null)));
  for (const id of cells) if (id != null) next = updateCard(moveCard(next, id, { zone: "regionMap" }), id, { face: "up" });
  return { ...next, regions: { ...regions, cells } };
}

/** The heroes that share at least one Trait with the region, each counted once (alep.faq-the-nine-are-abroad-region-tie). */
function heroesSharing(state: ScenarioState, region: string, ctx: ReduceContext): number {
  const traits = printedOf(ctx.cards, state.cards[region]?.code ?? "").traits;
  return state.seats.flatMap((seat) => seat.heroes).filter((hero) => traitsOf(state, hero, ctx).some((trait) => traits.includes(trait))).length;
}

/** PlaceStartRegion: the region with the most heroes sharing a Trait becomes the current region; the first player chooses among those tied (all regions when no hero shares a Trait). */
export function placeStartRegion(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const regions = state.regions;
  if (!regions || regions.current != null) return state;
  const counts = allRegions(regions).map((id) => [id, heroesSharing(state, id, ctx)] as const);
  const top = Math.max(0, ...counts.map(([, count]) => count));
  const tied = counts.filter(([, count]) => count === top).map(([id]) => id);
  const chosen = focus.chosen != null && tied.includes(focus.chosen) ? focus.chosen : tied.length === 1 ? tied[0] : null;
  if (chosen == null) return askTarget(state, { instruction: { verb: "PlaceStartRegion" }, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, ruleCause("alep.faq-the-nine-are-abroad-region-tie")) }, tied);
  return { ...state, regions: { ...regions, current: chosen } };
}
