// Rules: rr.step-6-4-1, rr.step-6-4-3, rr.damage, ltp.undefended-attack (data/rules/entries.json); ledger lines 303071:A:1, 303079:A:1, 303083:A:2.
// "After an undefended attack damages a hero you control" / "takes damage from an undefended attack": the combat hook `damaged` hears the damage of the enemy attack in progress (noteAttackDamage runs it for a defended and an undefended attack) and, when the attack had no defender,
// announces `undefendedDamaged` about each character the damage went onto, with the enemy as the other card. Damage reduced to 0 is no damage, so nothing is announced; the character destroyed by the damage is announced before its destruction (rr.damage), as `damagedByAttack` is.
import type { EngineStep } from "../../../core/intents.ts";
import { gameReads } from "../../../core/game-reads.ts";
import { isCharacterType, printedOf } from "../../../core/printed.ts";
import type { GameEvent, ScenarioState } from "../../../core/state.ts";
import { inPlay } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { queueEvent } from "../../../windows/queue.ts";
import { queueBeforeDestruction } from "../../defense/damage.ts";

/** The combat hook `damaged`: `before` holds the attack in progress as it was when its damage was dealt. Inert unless the game has a record that hears `undefendedDamaged`. */
export function undefendedDamaged(before: ScenarioState, after: ScenarioState, ctx: ReduceContext, _steps: EngineStep[]): ScenarioState {
  const attack = before.pendingAttack;
  if (!attack || !(attack.defenderId == null || attack.undefended) || !gameReads(after, ctx, '"undefendedDamaged"')) return after;
  let next = after;
  for (const now of Object.values(after.cards)) {
    const was = before.cards[now.id];
    if (!was || !inPlay(was.zone) || now.damage <= was.damage || !isCharacterType(printedOf(ctx.cards, now.code))) continue;
    const event: GameEvent = { trigger: "undefendedDamaged", seat: was.controller, cardId: now.id, subject: now.id, amount: now.damage - was.damage, other: attack.enemyId };
    next = inPlay(now.zone) ? queueEvent(next, event) : queueBeforeDestruction(next, event);
  }
  return next;
}

// Harry Goatleaf (303073) and Bree Pony (303075) read the attacking enemy of the combat damage dealt to a character: the event holds it only in a game with one of them, so every other game's state stays as it was.
export function breeReadsAttacker(state: ScenarioState): boolean {
  return Object.values(state.cards).some((card) => card.code === "303073" || card.code === "303075");
}
