// Rules: rr.resources, rr.optional-engagement, rr.defending-player, ltp.phase-6-combat (data/rules/entries.json); ledger lines 902303:A:2, 902304:A:2.
// The Drúadan Forest Nightmare's two bars on a player: the heroes with no resources cannot be declared against Drúadan Warrior (`barsResourcelessHeroes`), and Drúadan Stalker costs resources to engage optionally (`optionalEngageResources`). Both flags are inert in any other game.
import type { PrintedCard } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged, heldAmount, updateCard } from "../../../core/state.ts";

const REASON = "a hero with no resources cannot be declared against this enemy";

const dry = (state: ScenarioState, id: string): boolean => state.cards[id]?.zone === "heroes" && (state.cards[id]?.resources ?? 0) === 0;

/** Why a hero with no resources cannot be declared as an attacker against the enemy, or null. */
export function attackerBarred(state: ScenarioState, enemyId: string, attackerId: string): string | null {
  return state.modifiers.length > 0 && flagged(state, enemyId, "barsResourcelessHeroes") && dry(state, attackerId) ? REASON : null;
}

/** Why a hero with no resources cannot be declared as a defender against the attack in progress, or null. */
export function defenderBarred(state: ScenarioState, defender: PrintedCard, defenderId: string): string | null {
  const enemyId = state.pendingAttack?.enemyId;
  return enemyId != null && defender.type === "hero" && flagged(state, enemyId, "barsResourcelessHeroes") && dry(state, defenderId) ? REASON : null;
}

const pools = (state: ScenarioState, seat: number): string[] => (state.seats[seat]?.heroes ?? []).filter((id) => (state.cards[id]?.resources ?? 0) > 0);

/** Whether the seat cannot pay the resources the enemy asks for to be engaged optionally: its heroes hold fewer. */
export function engageUnpayable(state: ScenarioState, enemyId: string, seat: number): boolean {
  if (state.modifiers.length === 0) return false;
  const cost = heldAmount(state, enemyId, "optionalEngageResources");
  return cost > 0 && pools(state, seat).reduce((sum, id) => sum + (state.cards[id]?.resources ?? 0), 0) < cost;
}

/** The resources an optional engagement costs, taken from the seat's heroes, the richest pool first (a tie by the order of the heroes). */
export function payToEngage(state: ScenarioState, enemyId: string, seat: number): ScenarioState {
  let left = state.modifiers.length === 0 ? 0 : heldAmount(state, enemyId, "optionalEngageResources");
  let next = state;
  while (left > 0) {
    const richest = pools(next, seat).sort((a, b) => (next.cards[b]?.resources ?? 0) - (next.cards[a]?.resources ?? 0))[0];
    if (!richest) break;
    next = updateCard(next, richest, { resources: (next.cards[richest]?.resources ?? 0) - 1 });
    left -= 1;
  }
  return next;
}

/** TopUpResources: each hero of every player in play with fewer resources than the amount is given the missing ones (rr.resources; a hero with `noCardResources` gains none). */
export function topUpResources(state: ScenarioState, amount: number): ScenarioState {
  let next = state;
  for (const seat of state.seats.slice(0, state.seatCount)) {
    for (const id of seat.heroes) {
      const hero = next.cards[id];
      if (!hero || hero.resources >= amount || flagged(next, id, "noCardResources")) continue;
      next = updateCard(next, id, { resources: amount });
    }
  }
  return next;
}
