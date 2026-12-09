// Rules: rr.discard-pile-and-victory-display, rr.resources (data/rules/entries.json); ledger lines 304105:A:1, 304107:A:2.
// The condition kinds of the player cards of The Glittering Caves (src/catalog/effect-schema-conditions.ts): `discardShift` and `resourcesGained`.
import type { Condition } from "../../../../catalog/boundary.ts";
import type { Scope } from "../../../interpret/conditions.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { canShift } from "./discard.ts";
import { heroesGained } from "./gains.ts";

/** True or false for a condition of the family, null for any other kind. */
export function havenCondition(state: ScenarioState, condition: Condition, scope: Scope): boolean | null {
  if (condition.kind === "discardShift") return canShift(state, scope.sourceId, condition.steps);
  if (condition.kind === "resourcesGained") return heroesGained(state, scope.actor, condition.is);
  return null;
}
