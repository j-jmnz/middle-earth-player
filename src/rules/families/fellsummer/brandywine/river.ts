// Rules: alep.river-deck, rr.immune (data/rules/entries.json); ledger lines 310086:A:1, 310105:A:1.
// A River location going back into the River deck: the one Drogo cancels (shuffled back) and the active one Strong Current moves (to the bottom).
import { fallenBase } from "../../../core/derived-card.ts";
import { DECKS, shufflePile } from "../../../core/piles.ts";
import { flagged, inPlay, type ScenarioState, updateCard } from "../../../core/state.ts";
import { sideBCode } from "../../../core/side-b.ts";
import { moveCard } from "../../../core/zones.ts";
import { frameScope, refCard } from "../../../interpret/amounts.ts";
import type { Focus } from "../../../interpret/family-manifest.ts";

function intoRiver(state: ScenarioState, id: string): ScenarioState {
  return updateCard(moveCard(state, id, { zone: DECKS.river.deck }), id, { face: "down", controller: null, deck: "river" });
}

/** BrandywineRiverReturn: the revealed River location the Response is about goes back into the River deck, which is shuffled. */
export function riverReturn(state: ScenarioState, focus: Focus): ScenarioState {
  const id = refCard(state, "subject", frameScope(state, focus.seat, focus.sourceId));
  const card = id ? state.cards[id] : undefined;
  return card && inPlay(card.zone) ? shufflePile(intoRiver(state, card.id), DECKS.river.deck) : state;
}

/** BrandywineRiverSink: the active location goes to the bottom of the River deck, unless it is immune to card effects (Girdley Island Shores). */
export function riverSink(state: ScenarioState): ScenarioState {
  const id = state.activeLocation;
  return id && !flagged(state, id, "immuneToCardEffects") ? intoRiver(state, id) : state;
}

/** BrandywineFlip: the source turns to side B and goes to the staging area with no controller, or back to side A under the acting player, ready or exhausted as it was (rr.ownership-and-control). */
export function flip(state: ScenarioState, to: "A" | "B", focus: Focus): ScenarioState {
  const id = focus.sourceId;
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || !inPlay(card.zone)) return state;
  if (to === "A") return updateCard(moveCard(state, id, { zone: "play", seat: focus.seat }), id, { code: fallenBase(card.code), face: "A" });
  return updateCard(moveCard(state, id, { zone: "staging" }), id, { code: sideBCode(card.code), face: "B", controller: null });
}

/** Whether the card is Drogo Baggins, either side. */
export function isDrogo(state: ScenarioState, id: string): boolean {
  return fallenBase(state.cards[id]?.code ?? "") === "310086";
}
