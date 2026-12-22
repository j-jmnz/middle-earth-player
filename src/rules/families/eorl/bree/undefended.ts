// Rules: rr.step-6-4-1, rr.step-6-4-3, rr.damage, ltp.undefended-attack (data/rules/entries.json); ledger lines 303071:A:1, 303079:A:1, 303083:A:2.
// "After an undefended attack damages a hero you control" / "takes damage from an undefended attack": the combat hook `damaged` hears the damage of the enemy attack in progress (noteAttackDamage runs it for a defended and an undefended attack) and, when the attack had no defender,
// announces `undefendedDamaged` about each character the damage went onto, with the enemy as the other card. Damage reduced to 0 is no damage, so nothing is announced; the character destroyed by the damage is announced before its destruction (rr.damage), as `damagedByAttack` is.
import type { EngineStep } from "../../../core/intents.ts";
import { gameReads, gameReadsNode } from "../../../core/game-reads.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { announceAttackDamage } from "../../defense/damage.ts";

/** The combat hook `damaged`: `before` holds the attack in progress as it was when its damage was dealt. Inert unless the game has a record that hears `undefendedDamaged`. */
export function undefendedDamaged(before: ScenarioState, after: ScenarioState, ctx: ReduceContext, _steps: EngineStep[]): ScenarioState {
  const attack = before.pendingAttack;
  if (!attack || !(attack.defenderId == null || attack.undefended) || !gameReads(after, ctx, '"undefendedDamaged"')) return after;
  return announceAttackDamage(before, after, ctx, "undefendedDamaged", attack.enemyId);
}

// Harry Goatleaf (303073), Bree Pony (303075) and Wolf-biter (309058:A:3, a Forced record) read the attacking enemy of the combat damage dealt to a character ("combat damage just dealt", "damage from an undefended attack"): a record that answers `damageDealt` and asks about the event's other card.
// The state carries `damageOtherRead` only while a card in the game has one, so the damage step (core/damage.ts) stamps the enemy on the event only then and every other game's state stays as it was.
const readsOther = (node: Readonly<Record<string, unknown>>): boolean => node.trigger === "damageDealt" && (node.timing === "response" || node.timing === "forced") && JSON.stringify(node.condition ?? null).includes('"card":"other"');

/** Settle keeps `damageOtherRead` current: set while a card of the game has a record that reads the enemy of a damage dealt to a character. */
export function syncDamageOther(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const reads = gameReadsNode(state, ctx, "damageOtherRead", readsOther);
  if (reads === (state.damageOtherRead === true)) return state;
  const { damageOtherRead: _was, ...rest } = state;
  return reads ? { ...rest, damageOtherRead: true } : rest;
}
