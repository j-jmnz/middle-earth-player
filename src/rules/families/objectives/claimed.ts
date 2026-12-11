// Rules: rr.objective-cards, rr.attachment-cards (data/rules/entries.json); ledger lines 01108:A:2, 01103:A:2.
//
// "Discarded objective cards are returned to the staging area": a claimed objective whose printed text says it returns ("If detached, return
// Gandalf's Map to the staging area", 01108:A:2; "If unattached, return Gate Key to the staging area", 12071:A:1; the flag `returnsToStagingArea`
// those records set) goes back to the staging area when it is discarded or loses its hero. Any other claimed objective (Athelas 02063, the
// Rhudaur Clues 10110, 10112, 10114) counts as an attachment and is discarded with its host to its own deck's discard pile (rr.attachment-cards).
// An unclaimed objective that hangs on an encounter card and carries `returnsWhenHung` (The Black Serpent's stage 3A attaches one to the Serpent, 17108:A:1) goes back to the staging area when its host leaves play, controlled by nobody.
// Every place that sends a card away asks here (one decision, not four).
import { flagged, updateCard, type CardInstance, type ScenarioState } from "../../core/state.ts";
import type { Destination } from "../../core/zones.ts";
import { moveCard } from "../../core/zones.ts";
import { clueType, isClue } from "../eorl/clues.ts";

// The card is a claimed objective whose printed text returns it to the staging area, or an unclaimed one that hangs on its host and returns when it is released.
// A Clue (301018 to 301025) returns only when its host left play (`hostGone`); a card effect that discards it sends it to the encounter discard pile (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Readings, a Clue has no protection from "discard an attachment").
function returnsToStaging(state: ScenarioState, card: CardInstance | undefined, hostGone: boolean): boolean {
  if (!card) return false;
  if (isClue(state, card.id)) return hostGone;
  if (card.claimed === true) return flagged(state, card.id, "returnsToStagingArea");
  return card.controller == null && card.host != null && flagged(state, card.id, "returnsWhenHung");
}

// The staging area when the card is a claimed objective, otherwise `otherwise` (where the card would normally go).
export function claimedDestination(state: ScenarioState, card: CardInstance | undefined, otherwise: Destination, hostGone = false): Destination {
  return returnsToStaging(state, card, hostGone) ? { zone: "staging" } : otherwise;
}

// Moves the card to `otherwise`, or back to the staging area faceup when it is a claimed objective.
export function sendAway(state: ScenarioState, id: string, otherwise: Destination, hostGone = false): ScenarioState {
  const discarded = discardedDetached(state, id);
  if (discarded) return discarded;
  // A Clue discarded by an effect lies in the encounter discard pile, side A up, controlled by nobody.
  if (isClue(state, id) && !hostGone) return updateCard(moveCard(state, id, { zone: "encounterDiscard" }), id, { face: "up", claimed: undefined, controller: null });
  if (!returnsToStaging(state, state.cards[id], hostGone)) return moveCard(state, id, otherwise);
  return updateCard(moveCard(state, id, { zone: "staging" }), id, { face: clueType(state.cards[id] ?? {}) ? "B" : "up" });
}

// DiscardRestricted: the card goes to its controller's discard pile, or back to the staging area when its text returns it.
export function discardRestricted(state: ScenarioState, id: string): ScenarioState {
  const owner = state.cards[id]?.controller;
  return owner != null ? sendAway(state, id, { zone: "discard", seat: owner }) : state;
}

// A claimed objective that says it returns to the top of the encounter deck when its hero leaves play (the flag `returnsToEncounterDeck`, "Forced: After attached hero is damaged or leaves play, return this card to the top of the encounter deck", 02014:A:2) goes there
// facedown, controlled by nobody; null for any other card.
export function returnedToDeck(state: ScenarioState, id: string): ScenarioState | null {
  if (!state.cards[id]?.claimed || !flagged(state, id, "returnsToEncounterDeck")) return null;
  const moved = updateCard(moveCard(state, id, { zone: "encounterDeck" }), id, { face: "down", controller: null });
  return { ...moved, encounterDeck: [id, ...moved.encounterDeck.filter((entry) => entry !== id)] };
}

// A claimed objective that says it is discarded when it is detached (the flag `discardedWhenDetached`, "If detached, discard The Old Thrush", 50208:A:2) goes to the encounter discard pile faceup, controlled by nobody; null for any other card.
export function discardedDetached(state: ScenarioState, id: string): ScenarioState | null {
  if (!state.cards[id]?.claimed || !flagged(state, id, "discardedWhenDetached")) return null;
  return updateCard(moveCard(state, id, { zone: "encounterDiscard" }), id, { face: "up", controller: null });
}
