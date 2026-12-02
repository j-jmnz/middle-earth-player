// Rules: hob.venom-poison, hob.unconscious-characters, rr.effects, rr.travel (data/rules/entries.json); ledger lines 905807:A:1, 905804:A:2.
// The condition `canPoisonAllHeroes` and the Travel cost "give 1 poison to a hero he controls" that cannot be paid.
import type { Condition, Instruction } from "../../../catalog/boundary.ts";

import type { ScenarioState } from "../../core/state.ts";
import { livingSeats } from "../../core/state.ts";
import type { Scope } from "../../interpret/conditions.ts";
import { sharing } from "../breaking/areas.ts";

/** A seat whose deck holds a card and that controls a hero that is not unconscious: it can give 1 poison to a hero. */
function canGivePoison(state: ScenarioState, seat: number): boolean {
  const held = state.seats[seat];
  return held != null && held.deck.length > 0 && held.heroes.some((id) => state.cards[id]?.unconscious !== true);
}

/** `canPoisonAllHeroes`: every hero the actor controls is conscious and his deck holds at least a card for each. Null for any other condition. */
export function poisonCondition(state: ScenarioState, found: Condition, scope: Scope): boolean | null {
  if (found.kind !== "canPoisonAllHeroes") return null;
  const held = state.seats[scope.actor];
  if (!held || held.heroes.length === 0) return false;
  return held.heroes.every((id) => state.cards[id]?.unconscious !== true) && held.deck.length >= held.heroes.length;
}

/** The Travel line "A player at this stage must give 1 poison to a hero he controls": unpayable while no player of the first player's area can (rr.travel). */
export function givePoisonUnpayable(state: ScenarioState, instruction: Instruction): boolean {
  if (instruction.verb !== "GivePoison") return false;
  const seats = state.separate ? sharing(state, state.firstPlayer) : livingSeats(state);
  return !seats.some((seat) => canGivePoison(state, seat));
}
