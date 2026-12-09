// Rules: alep.cave, alep.caves-movement, alep.search-this-cave (data/rules/entries.json); ledger lines of the quest cards and the caves of The Glittering Caves. The `cave` condition kind: questions the records ask of the Caves Map.
import type { Condition } from "../../../../catalog/boundary.ts";
import { printedOf } from "../../../core/printed.ts";
import { livingSeats, type ScenarioState } from "../../../core/state.ts";
import type { Scope } from "../../../interpret/conditions.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { caveOfSeat } from "./map.ts";

/** The caves that hold no damage token. */
export function undamagedCaves(state: ScenarioState): string[] {
  return (state.caves?.cells ?? []).filter((id) => (state.cards[id]?.damage ?? 0) === 0);
}

/** The clue cards attached to a cave (facedown, hosted by it): the Search for the Horn cards and Helm's Horn once attached. */
export function cluesOn(state: ScenarioState, caveId: string): string[] {
  return Object.values(state.cards).filter((card) => card.zone === "under" && card.host === caveId).map((card) => card.id);
}

function holdsCave(state: ScenarioState, where: Extract<Condition, { kind: "cave" }>["where"], scope: Scope, ctx: ReduceContext): boolean {
  const caves = state.caves;
  if (!caves) return false;
  const here = caveOfSeat(state, scope.actor);
  switch (where) {
    case "atSource":
      return here != null && here === scope.sourceId;
    case "oneUndamaged":
      return undamagedCaves(state).length === 1;
    case "helmAtPlayer":
      return caves.helm != null && livingSeats(state).some((seat) => caveOfSeat(state, seat) === caves.helm);
    case "allAtUndamaged": {
      const [only] = undamagedCaves(state);
      return undamagedCaves(state).length === 1 && livingSeats(state).every((seat) => caveOfSeat(state, seat) === only);
    }
    case "atStream": {
      const card = here ? state.cards[here] : undefined;
      return card != null && printedOf(ctx.cards, card.code).traits.includes("Stream");
    }
    case "hasClue": {
      const on = scope.sourceId != null && caves.cells.includes(scope.sourceId) ? scope.sourceId : here;
      return on != null && cluesOn(state, on).length > 0;
    }
  }
}

/** The family's condition hook: true or false for the `cave` kind, null for any other. */
export function caveCondition(state: ScenarioState, condition: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  if (condition.kind !== "cave") return null;
  return holdsCave(state, condition.where, scope, ctx) === (condition.is !== false);
}
