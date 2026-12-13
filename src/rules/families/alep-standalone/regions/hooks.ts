// Rules: alep.exploring-middle-earth, alep.middle-earth-map, alep.faq-the-nine-are-abroad-revealing, alep.faq-501014 (data/rules/entries.json). What the map changes in the rules the core runs: the immunity of the enemies and locations off the current region, the travel
// phase (no travel to locations, a move to a region instead), the encounter phase (only the enemies met this round are engaged or check), the place of an enemy as it is revealed and when it returns to the staging area, and the conditions and Pick filters of the cards.
// Every function stops at `state.regions`, so a game with no Region card never reads past it.
import type { Condition, Instruction, PickSpec } from "../../../../catalog/boundary.ts";
import type { PrintedCard } from "../../../core/printed.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged, inPlay } from "../../../core/state.ts";
import { shadowCards } from "../../../core/zones.ts";
import { effectsOf } from "../../../windows/listen.ts";
import type { Scope } from "../../../interpret/conditions.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { traitsOf } from "../../misc/traits.ts";
import { onCurrentRegion, placeOnRegion, withoutPlace } from "./place.ts";
import { isMet } from "./round.ts";

/** Whether the map makes the card immune to player card effects: an enemy or a location in the staging area that is not on the current region, and (with Shadows of Terror in play) a Nazgûl enemy in any zone, the decks and the discard pile too. */
export function regionImmune(state: ScenarioState, id: string, printed: PrintedCard): boolean {
  if (!state.regions) return false;
  if (printed.type === "enemy" && printed.traits.includes("Nazgûl") && flagged(state, "table", "nazgulImmuneAnywhere")) return true;
  return (printed.type === "enemy" || printed.type === "location") && state.cards[id]?.zone === "staging" && !onCurrentRegion(state, id);
}

/** The Travel rule of the map: a Region card may be traveled to and a location may not ("You cannot travel to locations"); null while no map is laid or for any other card. */
export function regionTravelRule(state: ScenarioState, ctx: ReduceContext, id: string): boolean | null {
  if (!state.regions?.current) return null;
  const type = printedOf(ctx.cards, state.cards[id]?.code ?? "").type;
  return type === "region" ? false : type === "location" ? true : null;
}

/** An enemy that was not on the current region at any point of this round is barred from engagement checks, and from an optional engagement (rr.optional-engagement); an effect may engage any enemy. */
export function offRegionBar(state: ScenarioState, enemyId: string): boolean {
  return state.regions != null && !isMet(state, enemyId);
}

// The place a card's constant record gives it ("While not engaged, place this card on Eriador": a PlaceOnRegion at the top of a constant record), or null.
function placeRecord(ctx: ReduceContext, code: string): Extract<Instruction, { verb: "PlaceOnRegion" }> | null {
  for (const effect of effectsOf(ctx, code)) {
    if (effect.timing !== "constant") continue;
    const found = effect.instructions.find((instruction): instruction is Extract<Instruction, { verb: "PlaceOnRegion" }> => instruction.verb === "PlaceOnRegion");
    if (found) return found;
  }
  return null;
}

/** The enemy takes its place at the start of its reveal, before its When Revealed effects (alep.faq-the-nine-are-abroad-revealing): the reveal hook of the family. */
export function placeOnReveal(state: ScenarioState, id: string, ctx: ReduceContext): ScenarioState {
  const card = state.cards[id];
  const place = state.regions && card ? placeRecord(ctx, card.code) : null;
  return place ? placeOnRegion(state, place, { seat: state.firstPlayer, sourceId: id }, ctx, []) : state;
}

const isNazgul = (state: ScenarioState, id: string, ctx: ReduceContext): boolean => {
  const card = state.cards[id];
  if (!card) return false;
  const printed = printedOf(ctx.cards, card.code);
  return printed.type === "enemy" && printed.traits.includes("Nazgûl");
};

// The card lies on a region, on a border or beside the map.
const placed = (regions: NonNullable<ScenarioState["regions"]>, id: string): boolean => regions.at[id] != null || regions.between[id] != null || regions.beside[id] != null;

/**
 * The settle sweep: a card that left the staging area lies on no region any more (a card on a border or beside the map goes when it leaves play), an enemy back in the staging area returns to its region, a Nazgûl in the staging area that no record places lies on the
 * current region (`recommended`, docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md, The Nazgûl), and the Nazgûl enemies in play are noted in the order they entered play, by any route ("the Nazgûl enemy that entered play last").
 */
export function regionSweep(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const regions = state.regions;
  if (!regions) return state;
  const gone = Object.keys(regions.at).filter((id) => state.cards[id]?.zone !== "staging");
  const goneOff = [...Object.keys(regions.between), ...Object.keys(regions.beside)].filter((id) => !state.cards[id] || !inPlay(state.cards[id].zone));
  let next = gone.length === 0 && goneOff.length === 0 ? state : { ...state, regions: [...gone, ...goneOff].reduce((current, id) => withoutPlace(current, id), regions) };
  for (const id of next.staging) {
    const card = next.cards[id];
    const now = next.regions;
    if (!card || !now || placed(now, id) || printedOf(ctx.cards, card.code).type !== "enemy") continue;
    next = placeRecord(ctx, card.code) ? placeOnReveal(next, id, ctx) : isNazgul(next, id, ctx) ? placeOnRegion(next, { verb: "PlaceOnRegion", where: "current" }, { seat: next.firstPlayer, sourceId: id }, ctx, []) : next;
  }
  const after = next.regions;
  if (!after) return next;
  const here = [...next.staging, ...Object.values(next.cards).filter((card) => card.zone === "engaged").map((card) => card.id)].filter((id) => next.cards[id] && isNazgul(next, id, ctx));
  const order = [...after.nazgul.filter((id) => here.includes(id)), ...here.filter((id) => !after.nazgul.includes(id))];
  return order.length === after.nazgul.length && order.every((id, at) => after.nazgul[at] === id) ? next : { ...next, regions: { ...after, nazgul: order } };
}

/** The conditions `currentRegionIs` (the group's current region has the code or the Trait), `movedBetween` (the move the answered event announces was between the two regions the source lies between, either way) and `mapEasy`. */
export function regionCondition(state: ScenarioState, condition: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  const regions = state.regions;
  if (condition.kind === "currentRegionIs") {
    const current = regions?.current ? state.cards[regions.current] : undefined;
    if (!current) return false;
    return condition.code != null ? current.code === condition.code : printedOf(ctx.cards, current.code).traits.includes(condition.trait ?? "");
  }
  if (condition.kind === "movedBetween") {
    const pair = regions && scope.sourceId ? regions.between[scope.sourceId] : undefined;
    return pair != null && scope.subject != null && scope.other != null && ((pair[0] === scope.subject && pair[1] === scope.other) || (pair[1] === scope.subject && pair[0] === scope.other));
  }
  if (condition.kind === "regionHasToken") return regions?.current != null && (state.cards[regions.current]?.resources ?? 0) > 0;
  // The source enemy was dealt a shadow card with a shadow effect (a card with no shadow record is blank, 501028:A:2).
  if (condition.kind === "shadowEffectDealt") return shadowCards(scope.sourceId ? state.cards[scope.sourceId] : undefined).some((id) => effectsOf(ctx, state.cards[id]?.code ?? "").some((effect) => effect.timing === "shadow"));
  return condition.kind === "mapEasy" ? regions?.easy === true : null;
}

/** The Pick filters `onCurrentRegion` and `offCurrentRegion` (a card lying on the current region, or not), and `regionTrait` (`shares`: a card with a Trait the current region prints; `lacks`: none). Undefined when the filter is not the family's. */
export function regionPick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean | undefined {
  if (spec.onCurrentRegion === true) return onCurrentRegion(state, id);
  if (spec.offCurrentRegion === true) return state.regions != null && !onCurrentRegion(state, id);
  if (spec.regionTrait == null) return undefined;
  const current = state.regions?.current ? state.cards[state.regions.current] : undefined;
  const region = current ? printedOf(ctx.cards, current.code).traits : [];
  return traitsOf(state, id, ctx).some((trait) => region.includes(trait)) === (spec.regionTrait === "shares");
}

/** "Its attacks are immune to sentinel" (501013:A:1): a character another player controls may not defend an attack by an enemy that holds `immuneToSentinel`, which is the one way such a character defends. */
export function sentinelImmune(state: ScenarioState, defenderId: string): string | null {
  const attack = state.pendingAttack;
  if (!attack || state.modifiers.length === 0 || !flagged(state, attack.enemyId, "immuneToSentinel")) return null;
  const controller = state.cards[defenderId]?.controller;
  return controller != null && controller !== attack.seat ? "This enemy's attacks are immune to sentinel" : null;
}
