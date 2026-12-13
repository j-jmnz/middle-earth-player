// Rules: alep.middle-earth-map, alep.faq-the-nine-are-abroad-revealing, alep.faq-the-nine-are-abroad-staging (data/rules/entries.json); ledger lines 501016:A:2, 501027:A:1 to 501042:A:1, 501050:A:3 to 501052:A:4. Where a card lies on the map: on a region (a card in the staging area), on the border of two
// regions or beside the grid. The place is kept in `state.regions` (`at`, `between`, `beside`), so the card itself changes nowhere.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { frameScope, refCard } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import type { Focus } from "../../index.ts";
import { allRegions, regionByCode } from "./map.ts";
import { noteMet } from "./round.ts";
import type { RegionState } from "./types.ts";

/** The place of the card dropped: it lies on no region, on no border and beside nothing. */
export function withoutPlace(regions: RegionState, id: string): RegionState {
  const { [id]: _at, ...at } = regions.at;
  const { [id]: _beside, ...beside } = regions.beside;
  const { [id]: _between, ...between } = regions.between;
  return { ...regions, at, beside, between };
}

/** The region the card lies on, or null. */
export const regionOfCard = (state: ScenarioState, id: string): string | null => state.regions?.at[id] ?? null;

/** Whether the card lies on the group's current region. */
export function onCurrentRegion(state: ScenarioState, id: string): boolean {
  const regions = state.regions;
  return regions != null && regions.current != null && regions.at[id] === regions.current;
}

/** The regions with the Trait that hold no card with the same code as `id` (the Anduin River goes on a River region without a copy of it). */
function withoutCopy(state: ScenarioState, id: string, trait: string, ctx: ReduceContext): string[] {
  const regions = state.regions;
  const code = state.cards[id]?.code;
  if (!regions || !code) return [];
  return allRegions(regions).filter((region) => printedOf(ctx.cards, state.cards[region]?.code ?? "").traits.includes(trait) && !Object.entries(regions.at).some(([other, at]) => at === region && other !== id && state.cards[other]?.code === code));
}

/** PlaceOnRegion: the card (the source, or the last picked card) takes its place; a Trait region is chosen by the first player among the regions without a copy of the card (none left: the card lies on no region). */
export function placeOnRegion(state: ScenarioState, instruction: InstructionOf<"PlaceOnRegion">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const regions = state.regions;
  if (!regions) return state;
  const scope = frameScope(state, focus.seat, focus.sourceId);
  const id = refCard(state, instruction.card ?? "self", scope);
  if (id == null || !state.cards[id]) return state;
  const where = instruction.where;
  let region: string | null = null;
  if (where === "current") region = regions.current;
  else if (where === "event") region = scope.subject ?? null;
  else if ("code" in where) region = regionByCode(state, where.code);
  else if ("trait" in where) {
    const options = withoutCopy(state, id, where.trait, ctx);
    if (options.length === 0) return state;
    const chosen = focus.chosen != null && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : null;
    if (chosen == null) return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, ruleCause("alep.faq-the-nine-are-abroad-revealing")) }, options);
    region = chosen ?? null;
  }
  const bare = withoutPlace(regions, id);
  const tracked = instruction.track === true ? [...bare.nazgul.filter((other) => other !== id), id] : bare.nazgul;
  if (typeof where === "object" && "between" in where) {
    const [a, b] = [regionByCode(state, where.between[0]), regionByCode(state, where.between[1])];
    return a && b ? { ...state, regions: { ...bare, between: { ...bare.between, [id]: [a, b] } } } : state;
  }
  if (typeof where === "object" && "beside" in where) {
    const at = regionByCode(state, where.beside.code);
    return at ? { ...state, regions: { ...bare, beside: { ...bare.beside, [id]: { region: at, side: where.beside.side } } } } : state;
  }
  if (region == null) return state;
  const placed: ScenarioState = { ...state, regions: { ...bare, at: { ...bare.at, [id]: region }, nazgul: tracked } };
  return region === bare.current && printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "enemy" ? noteMet(placed, id) : placed;
}
