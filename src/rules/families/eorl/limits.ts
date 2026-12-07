// Rules: rr.step-6-4-2 (data/rules/entries.json); ledger lines 300066:A:1, 300066:A:2.
// Narrow Stair (The Battle for the Beacon): each player declares at most 1 attacker (so 1 attack) and defends at most 1 attack in each phase; the other attacks are undefended. The card's constants hold the table flags `oneAttackPerPhase` and `oneDefensePerPhase`,
// its Forced effects count each declaration on the seat until the end of the phase (`attackerDeclaredThisPhase`, `defenseDeclaredThisPhase`), and these two hooks refuse the next one. A declaration of several attackers at once is held to one by the enemies' `singleAttacker` flag.
import type { PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount } from "../../core/state.ts";

/** Why the character may not be declared as an attacker: its player declared an attacker this phase while Narrow Stair is in play; null otherwise. */
export function attackLimitReason(state: ScenarioState, attackerId: string): string | null {
  if (!flagged(state, "table", "oneAttackPerPhase")) return null;
  const seat = state.cards[attackerId]?.controller;
  return seat != null && heldAmount(state, `seat:${seat}`, "attackerDeclaredThisPhase") >= 1 ? "Narrow Stair: each player cannot declare more than 1 attack and more than 1 attacker each phase" : null;
}

/** Why the character may not defend: its player defended an attack this phase while Narrow Stair is the active location (the attack is undefended instead); null otherwise. */
export function defenseLimitReason(state: ScenarioState, _defender: PrintedCard, _cards: ReadonlyMap<string, PrintedCard>, defenderId: string): string | null {
  if (!flagged(state, "table", "oneDefensePerPhase")) return null;
  const seat = state.cards[defenderId]?.controller;
  return seat != null && heldAmount(state, `seat:${seat}`, "defenseDeclaredThisPhase") >= 1 ? "Narrow Stair: each player cannot defend more than 1 attack each phase" : null;
}
