// Rules: rr.lasting-effects (data/rules/entries.json); ledger line 500021:A:1. "You cannot declare defenders or attackers this round": the seat holds `cannotFight` until the end of the round, so a character of that seat that enters play later is barred too.
import type { ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";

/** Why the character may not be declared as an attacker or a defender, or null: its controller's seat holds `cannotFight`. */
export function fightBarred(state: ScenarioState, id: string): string | null {
  const seat = state.cards[id]?.controller;
  if (seat == null || state.modifiers.length === 0 || !flagged(state, `seat:${seat}`, "cannotFight")) return null;
  return "You cannot declare defenders or attackers this round.";
}
