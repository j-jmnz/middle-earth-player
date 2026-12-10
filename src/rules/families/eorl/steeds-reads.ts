// Rules: alep.steeds, alep.capturing-steeds, rr.travel, rr.cost (data/rules/entries.json); ledger lines 302055:A:3, 302063:A:2, 302063:A:3 (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Steeds).
// What the records read of the steeds: the amount `steeds` (the steeds on a card), the pick filters `hasSteeds` and `awaitsSteed` (an enemy that has not yet taken its entering steed), and the Travel cost of Shores of Anduin that no enemy can pay.
import type { Amount, Instruction, PickSpec } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";
import type { AmountScope } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { enemiesInPlay, steedsOn } from "./steeds.ts";
import { steedsRead } from "./steeds-verbs.ts";

/** The amount `steeds`: the family's own read of the steeds on a card, or null for any other amount. */
export function steedsAmount(state: ScenarioState, amount: Exclude<Amount, number>, scope: AmountScope): number | null {
  return amount.steeds == null ? null : steedsRead(state, amount.steeds, scope);
}

/** The family's steed filters: false takes the card out of the pick; a pick that names neither is left to the core. */
export function steedsPick(state: ScenarioState, id: string, spec: PickSpec): boolean {
  if (spec.hasSteeds != null && steedsOn(state, id) > 0 !== spec.hasSteeds) return false;
  return spec.awaitsSteed !== true || !flagged(state, id, "steedTaken");
}

/** Whether this instruction of a Travel line is a cost the players cannot pay now: "each enemy in the staging area captures its steeds" with no enemy in the staging area (rr.cost: it cannot change the game state). */
export function steedsTravelUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext): boolean {
  return instruction.verb === "CaptureSteeds" && instruction.each === "enemyInStaging" && enemiesInPlay(state, ctx.cards, true).length === 0;
}
