// Rules: alep.exploring-middle-earth (data/rules/entries.json); ledger lines 501011:B:1, 501012:A:1, 501015:A:3, 501018:A:2 to 501034:A:3, 501035:A:2. The resource tokens on the regions: they lie on the Region card (`resources`). Each token placed is announced (`regionTokenPlaced`), and a third one
// is announced again (`regionHoldsThree`), which the stage's Forced effect answers by removing the three and placing a Nazgûl enemy, so tokens never pile above 3 on a region.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { frameScope } from "../../../interpret/amounts.ts";
import { askTarget } from "../../../windows/choices.ts";
import { queueEvent } from "../../../windows/queue.ts";
import type { Focus } from "../../index.ts";
import { neighborOf, orthogonalNeighbors, regionByCode } from "./map.ts";
import type { Direction } from "./types.ts";

/** One token goes on the region and is announced; a region that now holds three is announced too. */
export function addRegionToken(state: ScenarioState, region: string, seat: number): ScenarioState {
  const card = state.cards[region];
  if (!card) return state;
  const placed = updateCard(state, region, { resources: card.resources + 1 });
  const announced = queueEvent(placed, { trigger: "regionTokenPlaced", seat, subject: region });
  return card.resources + 1 >= 3 ? queueEvent(announced, { trigger: "regionHoldsThree", seat, subject: region }) : announced;
}

/** The regions next to the current one in the directions named, each once. */
function inDirections(state: ScenarioState, directions: readonly Direction[]): string[] {
  const regions = state.regions;
  const current = regions?.current;
  if (!regions || !current) return [];
  return [...new Set(directions.flatMap((direction) => neighborOf(regions, current, direction) ?? []))];
}

/** Asks the actor which of the regions takes the token, or returns the only one; null when none is offered or the question was asked. */
function chosenRegion(state: ScenarioState, instruction: InstructionOf<"PlaceRegionTokens"> | InstructionOf<"MoveRegionToken">, options: readonly string[], focus: Focus, steps: EngineStep[]): { region: string } | { state: ScenarioState } | null {
  const picked = focus.chosen != null && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : null;
  if (picked != null) return { region: picked };
  return options.length === 0 ? null : { state: askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, ruleCause("alep.exploring-middle-earth")) }, options) };
}

/** PlaceRegionTokens: `amount` tokens on the current region, on the region of the event, on a region by its code or on the one the actor chooses among those next to the current region in the directions named. */
export function placeRegionTokens(state: ScenarioState, instruction: InstructionOf<"PlaceRegionTokens">, focus: Focus, steps: EngineStep[]): ScenarioState {
  const regions = state.regions;
  if (!regions) return state;
  const where = instruction.where;
  let region: string | null | undefined;
  if (where === "current") region = regions.current;
  else if (where === "event") region = frameScope(state, focus.seat, focus.sourceId).subject;
  else if ("code" in where) region = regionByCode(state, where.code);
  else {
    const found = chosenRegion(state, instruction, inDirections(state, where.oneOf), focus, steps);
    if (found == null) return state;
    if ("state" in found) return found.state;
    region = found.region;
  }
  if (!region) return state;
  let next = state;
  for (let token = 0; token < instruction.amount; token += 1) next = addRegionToken(next, region, focus.seat);
  return next;
}

/** RemoveRegionTokens: `amount` tokens (all when absent) leave the region of the event, or every region. */
export function removeRegionTokens(state: ScenarioState, instruction: InstructionOf<"RemoveRegionTokens">, focus: Focus): ScenarioState {
  const regions = state.regions;
  if (!regions) return state;
  const targets = instruction.on === "every" ? regions.cells.filter((id): id is string => id != null) : [frameScope(state, focus.seat, focus.sourceId).subject].filter((id): id is string => id != null && regions.cells.includes(id));
  return targets.reduce((next, id) => updateCard(next, id, { resources: Math.max(0, instruction.amount == null ? 0 : (next.cards[id]?.resources ?? 0) - instruction.amount) }), state);
}

/** MoveRegionToken (Dúnedain Tracker, 501015:A:3): a token of the current region goes to the region north, east, south or west of it that the actor chooses; no token on the current region moves nothing. */
export function moveRegionToken(state: ScenarioState, instruction: InstructionOf<"MoveRegionToken">, focus: Focus, steps: EngineStep[]): ScenarioState {
  const regions = state.regions;
  const current = regions?.current;
  if (!regions || !current || (state.cards[current]?.resources ?? 0) < 1) return state;
  const found = chosenRegion(state, instruction, orthogonalNeighbors(regions, current), focus, steps);
  if (found == null) return state;
  if ("state" in found) return found.state;
  return addRegionToken(updateCard(state, current, { resources: (state.cards[current]?.resources ?? 1) - 1 }), found.region, focus.seat);
}
