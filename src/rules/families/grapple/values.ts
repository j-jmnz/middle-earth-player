// Rules: dcce.grapple (data/rules/entries.json); ledger lines 12051:A:1, 12055:A:2, 12041:B:2, 12042:A:2. What the grapple family reads: the enemies grappled with each location, the Threat they add to it,
// and the numbers a record asks for ("the number of enemies grappled with locations in the staging area", "each resource token on a Raider enemy", "the total Threat of any one Ship location").
import type { Condition, PickSpec } from "../../../catalog/boundary.ts";

import type { AmountScope } from "../../interpret/amounts.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { printedOf } from "../../core/printed.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { shownSide } from "../dreamchaser/faces.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";
import { modifiedStat } from "../../core/keywords.ts";
import { isElite } from "../sea/routes.ts";
import { traitWords } from "../alliance/widen.ts";

const CHANGE_OF_PLANS = "12040";

/** An enemy whose damage the stage that just left held back (rr.destroy; ledger lines 12039:B:1, 12040:B:1): Captain Sahír and Na'asiyah were indestructible under Take the Ship!, so the damage
 * on them waits, lethal, for the When Revealed of Change of Plans that turns them into allies; no other enemy in any stage's When Revealed is held. */
export function heldByLapsedStage(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  const printed = printedOf(ctx.cards, state.cards[id]?.code ?? "");
  if (printed.type !== "enemy" || !isElite(printed)) return false;
  return state.stack.some((frame) => frame.frame === "whenRevealed" && frame.cardId != null && state.cards[frame.cardId]?.zone === "questStage" && state.cards[frame.cardId]?.code === CHANGE_OF_PLANS);
}

/** The Threat a grappled enemy adds to the location it is grappled with (dcce.grapple: "it adds 2 Threat to the Threat of the location"). */
export const GRAPPLE_THREAT = 2;

const GRAPPLED: WeakMap<ScenarioState, ReadonlyMap<string, readonly string[]>> = new WeakMap();

// The grappled enemies by the location they are grappled with, in instance order. A state is never changed once the reducer returns it, so the index is kept for as long as the state lives.
function indexOf(state: ScenarioState): ReadonlyMap<string, readonly string[]> {
  const known = GRAPPLED.get(state);
  if (known) return known;
  const found = new Map<string, string[]>();
  for (const card of Object.values(state.cards)) {
    if (card.zone !== "grappled" || card.host == null) continue;
    found.set(card.host, [...(found.get(card.host) ?? []), card.id]);
  }
  GRAPPLED.set(state, found);
  return found;
}

/** The enemies grappled with the location. */
export function grappledWith(state: ScenarioState, locationId: string): readonly string[] {
  return indexOf(state).get(locationId) ?? [];
}

/** The Threat the location's grappled enemies add to it (2 each). */
export function grappleThreat(state: ScenarioState, locationId: string): number {
  const arms = grappledWith(state, locationId).length;
  return arms === 0 ? 0 : arms * (flagged(state, locationId, "grappleThreatThree") ? 3 : GRAPPLE_THREAT);
}

/** The locations in play (the staging area and the active location) with no enemy grappled with them (`ungrappled` amount: "for each location in play that is not grappled", 905008:A:1). */
export function ungrappledCount(state: ScenarioState, ctx: ReduceContext): number {
  return Object.values(state.cards).filter((card) => (card.zone === "staging" || card.zone === "activeLocation" || card.zone === "secondActiveLocation") && printedOf(ctx.cards, card.code).type === "location" && grappledWith(state, card.id).length === 0).length;
}

/** The `grappledSelf` condition: an enemy is grappled with the source location ("While Captain's Quarters is grappled", 905002:A:1). */
export function grappledSelfHolds(state: ScenarioState, sourceId: string | null): boolean {
  return sourceId != null && grappledWith(state, sourceId).length > 0;
}

/** The resource tokens a card counts as holding: none while it is considered to have no resources (flag `noResourcesRead`), else its tokens (905002:A:1). */
export function resourcesRead(state: ScenarioState, id: string): number {
  const card = state.cards[id];
  return card == null || flagged(state, id, "noResourcesRead") ? 0 : card.resources;
}

/** Every enemy grappled with a location in the staging area (`grappled` amount). */
export function grappledCount(state: ScenarioState): number {
  let count = 0;
  for (const arms of indexOf(state).values()) count += arms.length;
  return count;
}

/** The `locationThreat` condition: a location in play with the trait has a total Threat (the grappled enemies' included) of at least `min`. */
export function locationThreatHolds(state: ScenarioState, condition: Extract<Condition, { kind: "locationThreat" }>, ctx: ReduceContext): boolean {
  return Object.values(state.cards).some((card) => {
    if (card.zone !== "staging" && card.zone !== "activeLocation" && card.zone !== "secondActiveLocation") return false;
    const printed = printedOf(ctx.cards, card.code);
    return printed.type === "location" && traitWords(condition.trait).some((word) => printed.traits.includes(word)) && modifiedStat(state, card, "threat", ctx.cards) >= condition.min;
  });
}

/** The `resourcesOn` amount: the resource tokens on the cards that match, added up, or with `most` the most on any one of them. */
export function resourcesOnMatching(state: ScenarioState, pick: PickSpec, scope: AmountScope, ctx: ReduceContext, most = false): number {
  const held = pickCandidates(state, pick, scope.actor, [], scope.sourceId, ctx, undefined, undefined, true).map((id) => resourcesRead(state, id));
  return most ? Math.max(0, ...held) : held.reduce((sum, count) => sum + count, 0);
}

/** The `side` Pick filter: the card shows that side. */
export function sidePickMatches(state: ScenarioState, id: string, spec: PickSpec): boolean {
  const card = state.cards[id];
  return spec.side == null || (card != null && shownSide(card) === spec.side);
}
