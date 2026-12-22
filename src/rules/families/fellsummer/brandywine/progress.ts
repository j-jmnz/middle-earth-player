// Rules: rr.active-location (data/rules/entries.json); ledger lines 310102:A:2, 310103:A:1, 310104:A:2.
// Sandbank takes progress before the active location, and Enraged Swans' shadow charges the damage dealt to the attacking enemy to a Raft.
import { ruleCause } from "../../../core/cause.ts";
import { destroyCard } from "../../../core/destroy.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { PrintedCard } from "../../../core/printed.ts";
import { flagged, type ScenarioState, updateCard } from "../../../core/state.ts";
import { questPointsOf } from "../../../quest/quest.ts";
import { notePlaced, progressRoom } from "../../south/locations.ts";
import { raftOf, removeRaftTokens } from "./raft.ts";

/** Progress headed for an active location goes on each Sandbank in the staging area first, the fuller first (the choice between two only changes which holds the part; a full one is explored). Returns the progress left. */
export function sandbankFirst(state: ScenarioState, amount: number, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[]): { state: ScenarioState; remaining: number } {
  let next = state;
  let remaining = amount;
  if (!state.activeLocation || state.modifiers.length === 0) return { state, remaining };
  const banks = state.staging.filter((id) => flagged(state, id, "brandywineProgressFirst")).sort((left, right) => (state.cards[right]?.progress ?? 0) - (state.cards[left]?.progress ?? 0));
  for (const id of banks) {
    const bank = next.cards[id];
    const placed = bank ? Math.min(remaining, progressRoom(next, id, cards)) : 0;
    if (!bank || placed <= 0) continue;
    next = notePlaced(updateCard(next, id, { progress: bank.progress + placed }), id, placed, cards);
    steps.push({ kind: "progress", targetId: id, amount: placed, cause: ruleCause("rr.step-3-4") });
    remaining -= placed;
    const points = questPointsOf(next, bank, cards);
    if (points != null && bank.progress + placed >= points) next = destroyCard(next, id, cards, steps, true);
  }
  return { state: next, remaining };
}

/** Damage just dealt to an enemy that holds `brandywineDamageCostsRaft` removes as many tokens from the Raft of the player it is engaged with (the first player when it is engaged with none). */
export function damageCostsRaft(state: ScenarioState, enemyId: string, dealt: number, cards: ReadonlyMap<string, PrintedCard>): ScenarioState {
  return removeRaftTokens(state, state.cards[enemyId]?.controller ?? state.firstPlayer, dealt, cards);
}

/** Zealous Beaver (310102:A:2): the damage its attack would deal is canceled and as many tokens leave the Raft of the damaged character's player, else null. */
export function damageToRaft(state: ScenarioState, enemyId: string, assigned: string, raw: number, cards: ReadonlyMap<string, PrintedCard>): ScenarioState | null {
  if (raw <= 0 || !flagged(state, enemyId, "brandywineDamageToRaft")) return null;
  const seat = state.cards[assigned]?.controller ?? state.cards[enemyId]?.controller ?? state.firstPlayer;
  return flagged(state, "table", "brandywineRaftBecomesDamage") || raftOf(state, seat, cards) ? removeRaftTokens(state, seat, raw, cards) : null;
}
