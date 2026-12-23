// Rules: rr.active-location (data/rules/entries.json); ledger lines 310102:A:2, 310104:A:2.
// The damage that goes to a Raft: Zealous Beaver's, and Enraged Swans' shadow, which charges the damage dealt to the attacking enemy.
import { flagged, type ScenarioState } from "../../../core/state.ts";
import type { PrintedCard } from "../../../core/printed.ts";
import { damageShield } from "../../wilderland/shield.ts";
import { damageDealt } from "../dealt.ts";
import { raftOf, removeRaftTokens } from "./raft.ts";

type Cards = ReadonlyMap<string, PrintedCard>;

/** BrandywineChargeRaft: the attacking enemy is charged to the Raft of the defending player until the end of the round, noted as the seat plus 1. */
export function chargeRaft(state: ScenarioState, seat: number, sourceId: string | null): ScenarioState {
  const enemyId = state.pendingAttack?.enemyId;
  if (!enemyId) return state;
  return { ...state, modifiers: [...state.modifiers, { instanceId: enemyId, sourceId: sourceId ?? enemyId, stat: "brandywineDamageCostsRaft", amount: seat + 1, until: "endOfRound" }] };
}

/** Damage just dealt to an enemy that holds `brandywineDamageCostsRaft` removes as many tokens from the Raft of each defending player who was charged for it. */
export function damageCostsRaft(state: ScenarioState, enemyId: string, dealt: number, cards: Cards): ScenarioState {
  return state.modifiers
    .filter((modifier) => modifier.instanceId === enemyId && modifier.stat === "brandywineDamageCostsRaft")
    .reduce((next, modifier) => removeRaftTokens(next, modifier.amount - 1, dealt, cards), state);
}

/** Zealous Beaver (310102:A:2): the damage its attack would deal is canceled and as many tokens leave the Raft of the damaged character's player, else null. The damage is what the character would really take: a shield that canceled part of it is spent. */
export function damageToRaft(state: ScenarioState, enemyId: string, assigned: string, raw: number, cards: ReadonlyMap<string, PrintedCard>): ScenarioState | null {
  if (raw <= 0 || !flagged(state, enemyId, "brandywineDamageToRaft")) return null;
  const seat = state.cards[assigned]?.controller ?? state.cards[enemyId]?.controller ?? state.firstPlayer;
  if (!flagged(state, "table", "brandywineRaftBecomesDamage") && !raftOf(state, seat, cards)) return null;
  const dealt = damageDealt(state, assigned, raw, cards);
  return dealt > 0 ? removeRaftTokens(damageShield(state, assigned, raw).state, seat, dealt, cards) : null;
}
