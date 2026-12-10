// Rules: alep.cave, alep.caves-movement, alep.search-this-cave (data/rules/entries.json); ledger lines of the quest cards and the caves of The Glittering Caves. The `cave` condition kind: questions the records ask of the Caves Map.
import type { Condition } from "../../../../catalog/boundary.ts";
import { printedOf } from "../../../core/printed.ts";
import { flagged, livingSeats, type ScenarioState } from "../../../core/state.ts";
import { cardsUnder } from "../../../core/zones.ts";
import type { Scope } from "../../../interpret/conditions.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { stepsToward } from "./helm.ts";
import { caveOfSeat, distance } from "./map.ts";
import { ownedCards } from "./costs.ts";
import { destinations } from "./move.ts";

/** The caves that hold no damage token. */
export function undamagedCaves(state: ScenarioState): string[] {
  return (state.caves?.cells ?? []).filter((id) => (state.cards[id]?.damage ?? 0) === 0);
}

/** The clue cards attached to a cave (facedown, hosted by it): the Search for the Horn cards and Helm's Horn once attached. */
export function cluesOn(state: ScenarioState, caveId: string): string[] {
  return cardsUnder(state, caveId);
}

function holdsCave(state: ScenarioState, condition: Extract<Condition, { kind: "cave" }>, scope: Scope, ctx: ReduceContext): boolean {
  const caves = state.caves;
  if (!caves) return false;
  const here = caveOfSeat(state, scope.actor);
  switch (condition.where) {
    case "atSource":
      return here != null && (here === scope.sourceId || (scope.sourceId != null && here === state.cards[scope.sourceId]?.host));
    case "oneUndamaged":
      return undamagedCaves(state).length === 1;
    case "helmAtPlayer":
      return caves.helm != null && livingSeats(state).some((seat) => caveOfSeat(state, seat) === caves.helm);
    case "helmNear":
      return here != null && caves.helm != null && (distance(caves, here, caves.helm) ?? 99) <= 1;
    case "helmCanStep":
      return stepsToward(state).length > 0;
    case "helmHere":
      return here != null && caves.helm === here;
    case "allAtUndamaged": {
      const [only] = undamagedCaves(state);
      return undamagedCaves(state).length === 1 && livingSeats(state).every((seat) => caveOfSeat(state, seat) === only);
    }
    case "atStream": {
      const card = here ? state.cards[here] : undefined;
      return card != null && printedOf(ctx.cards, card.code).traits.includes("Stream");
    }
    case "progressHere":
      return here != null && (state.cards[here]?.progress ?? 0) >= (condition.atLeast ?? 1);
    case "moved":
      return flagged(state, `seat:${scope.actor}`, "movedThisRound");
    case "engagedUnmoved":
      // The source enemy is engaged with a player whose token has not moved this round (the Forgotten Shades, 304118:A:2).
      return scope.sourceId != null && livingSeats(state).some((seat) => state.seats[seat]?.engaged.includes(scope.sourceId!) && !flagged(state, `seat:${seat}`, "movedThisRound"));
    case "canMove":
      return destinations(state, scope.actor, "connected", ctx).length > 0;
    case "canMoveAdjacent":
      return destinations(state, scope.actor, "adjacent", ctx).length > 0;
    case "canMoveWithin2":
      return destinations(state, scope.actor, "within2", ctx).length > 0;
    case "searchOrMove2":
      // Secret Passage's choice has an option that can resolve: a clue to search here, or a cave 1 or 2 steps away to move to (304138:A:2).
      return holdsCave(state, { ...condition, where: "canSearch" }, scope, ctx) || destinations(state, scope.actor, "within2", ctx).length > 0;
    case "hasCostly":
      // The actor controls an ally or attachment (with a printed cost of `atLeast` or more): the cost of Fork's Travel Action has a card to discard (304130:A:2).
      return ownedCards(state, scope.actor, ctx.cards).some((id) => (printedOf(ctx.cards, state.cards[id]?.code ?? "").cost ?? 0) >= (condition.atLeast ?? 0));
    case "attackerEngaged":
      // The enemy that attacks (the event's subject) is engaged with the defending player, or is considered engaged with each player (Helm Hammerhand side B); not one that attacks from the staging area on its own (Guarded Hall, 304139:A:1).
      return scope.subject != null && (state.seats[scope.actor]?.engaged.includes(scope.subject) === true || (state.cards[scope.subject]?.zone === "staging" && flagged(state, scope.subject, "engagedWithAll")));
    case "canSearch": {
      const on = scope.sourceId != null && caves.cells.includes(scope.sourceId) ? scope.sourceId : here;
      if (on == null || cluesOn(state, on).length === 0) return false;
      // "All players must be at the undamaged cave before a player can search that cave" (304143:B:1).
      const [only] = undamagedCaves(state);
      return !flagged(state, "table", "searchNeedsAllPlayers") || only !== on || livingSeats(state).every((seat) => caveOfSeat(state, seat) === only);
    }
  }
}

/** The family's condition hook: true or false for the `cave` kind, null for any other. */
export function caveCondition(state: ScenarioState, condition: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  if (condition.kind !== "cave") return null;
  return holdsCave(state, condition, scope, ctx) === (condition.is !== false);
}

/** How much less the enemy's engagement cost is for this seat's check: 30 for a Forgotten Shade against a player whose token has not moved this round (304118:A:1). */
export function unmovedCheckCut(state: ScenarioState, enemyId: string, seat: number): number {
  return state.modifiers.length > 0 && flagged(state, enemyId, "lessEngagementVsUnmoved") && !flagged(state, `seat:${seat}`, "movedThisRound") ? 30 : 0;
}
