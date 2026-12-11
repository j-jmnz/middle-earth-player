// Rules: alep.faq-player-objectives, trg.secrecy (data/rules/entries.json); ledger lines 307021:B:1, 307021:B:2.
// The secrecy level: a player is in secrecy while their threat is at most 20, a level Keep It Secret raises ("Raise your secrecy level by 1 for the remainder of the game"). The raise is the flag `secrecyRaise` the seat holds;
// every Secrecy check reads the level here (player/cost-rules.ts, player/attach.ts, families/misc/cost.ts).
import type { Condition } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount, livingSeats } from "../../core/state.ts";
import { seatThreat } from "../play/hooks.ts";

const SECRECY_LEVEL = 20;

/** The highest threat at which the seat's cards gain their Secrecy: 20, and more for each raise the seat holds. */
export function secrecyLevel(state: ScenarioState, seat: number): number {
  return SECRECY_LEVEL + Math.max(0, heldAmount(state, `seat:${seat}`, "secrecyRaise"));
}

/** The condition `eachInSecrecy`: at least `min` living players and each one's threat is within its secrecy level. Null for any other condition. */
export function eachInSecrecyHolds(state: ScenarioState, condition: Condition): boolean | null {
  if (condition.kind !== "eachInSecrecy") return null;
  const seats = livingSeats(state);
  return seats.length >= condition.min && seats.every((seat) => seatThreat(state, seat) <= secrecyLevel(state, seat));
}
