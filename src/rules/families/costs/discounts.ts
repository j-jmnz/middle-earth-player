// Rules: rr.lasting-effects, rr.cost (data/rules/entries.json).
// How a card effect puts a discount on the state (core/discount-types.ts): `ReduceNextCost` (verbs.ts) and the verbs of the player cards that grant a rider to a card they name (Secrecy, no resource match, a search's cost cut).
import type { Discount, ScenarioState } from "../../core/state.ts";

/** The state with the discount added; the cost rules (player/cost-rules.ts) read and spend it. */
export function addDiscount(state: ScenarioState, discount: Discount): ScenarioState {
  return { ...state, discounts: [...(state.discounts ?? []), discount] };
}

/** A discount of any card the seat plays that stacks on the others (every one that fits the card applies and is spent with it); `fields` give its amount, its end and its riders. */
export function stackingDiscount(seat: number, sourceId: string | null, fields: Pick<Discount, "amount" | "until"> & Partial<Pick<Discount, "noMatch" | "secrecy" | "cardId" | "round">>): Discount {
  return { seat, sourceId: sourceId ?? "", pick: { type: "card", control: "you" }, ...fields, stacks: true };
}
