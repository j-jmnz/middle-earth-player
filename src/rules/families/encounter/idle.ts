// Rules: rr.triggered-ability, rr.cost (data/rules/entries.json).
// The idle check of the encounter family's verbs (src/rules/player/potential.ts, Whether an ability could change the game): MoveEncounterCard of the top card of the encounter discard
// pile changes nothing when that pile is empty, and so does a move of the top card of the encounter deck when that deck is empty and the move does not refill it (Sting: "discard the top card of the encounter deck").
import { refCard } from "../../interpret/amounts.ts";
import type { IdleHook } from "../../interpret/family-manifest.ts";
import { refillsEmptyDeckNow } from "../../interpret/verbs.ts";
import { conditionScope } from "../../player/idle-reads.ts";
import { activationBarred } from "../quest/activate-bar.ts";

export const encounterIdle: IdleHook = (state, instruction, sourceId, frame, ctx) => {
  // A travel to a card the effect already names (Strider's Path: the location just revealed) does nothing when the players cannot make it active (families/quest/activate-bar.ts).
  if (instruction.verb === "TravelTo" && instruction.target != null && instruction.target !== "picked") {
    const id = refCard(state, instruction.target, conditionScope(frame, sourceId));
    return id != null && activationBarred(state, id, sourceId, "travel", ctx) ? true : null;
  }
  if (instruction.verb !== "MoveEncounterCard") return null;
  if (instruction.card === "discardTop") return state.encounterDiscard.length === 0;
  // The move reads the deck as it stands. The engine resets the deck from the discard pile at the end of a reveal and in Hide (rr.running-out-of-cards), not in the move, so an empty deck has
  // no card to move in any phase unless the Nightmare refill at any time puts the discard pile back first (`refillsEmptyDeckNow`). The quest-phase table of the test is what the engine holds today.
  if (instruction.card === "deckTop") return state.encounterDeck.length === 0 && !refillsEmptyDeckNow(state);
  return false;
};
