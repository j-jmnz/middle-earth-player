// Rules: rr.damage, rr.step-6-4-3, rr.shadow-effects (data/rules/entries.json); ledger line 904811:A:2 (Infiltration, Raid on the Grey Havens Nightmare). "Damage from this attack is dealt to an Aflame location in play instead of the defending character": the shadow effect names the
// location (the defending player picks one), and the attack's damage, the enemy's Attack less the Defense of the character that defends (all of it undefended), is placed on that one card in place of the character's.
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { lastPicked } from "../../interpret/player-verbs.ts";
import { defenseAsDefender, modifiedStat, placeDamage } from "../../core/keywords.ts";
import { ruleCause } from "../../core/cause.ts";
import type { PendingAttack, ScenarioState } from "../../core/state.ts";
import { flagged, inPlay } from "../../core/state.ts";

/** SendAttackDamageToPicked: the attack in progress sends its damage to the last picked card. Nothing happens with no location picked. */
export function sendAttackDamageToPicked(state: ScenarioState): ScenarioState {
  const attack = state.pendingAttack;
  const target = lastPicked(state);
  if (!attack || !target || !state.cards[target]) return state;
  return { ...state, pendingAttack: { ...attack, damageTo: target } };
}

/** The attack's damage placed on the card a shadow effect named, or null when the attack names none (or the card left play: the damage then goes to the character as usual). */
export function redirectedStrike(state: ScenarioState, attack: PendingAttack, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  const target = attack.damageTo ? state.cards[attack.damageTo] : undefined;
  const enemy = state.cards[attack.enemyId];
  if (!target || !enemy || !inPlay(target.zone)) return null;
  const strength = modifiedStat(state, enemy, "attack", ctx.cards);
  const defended = attack.defenderId != null && attack.undefended !== true && inPlay(state.cards[attack.defenderId]?.zone ?? "removed");
  const defense = defended && attack.defenderId != null ? defenseAsDefender(state, attack.defenderId, ctx.cards) : 0;
  const damage = flagged(state, enemy.id, "dealsNoDamage") ? 0 : Math.max(0, strength - defense);
  steps.push({ kind: "strike", side: "enemy", enemyId: attack.enemyId, targetId: target.id, attack: strength, defense, undefended: !defended, cause: ruleCause("rr.step-6-4-3") });
  return placeDamage(state, target.id, damage, ctx.cards, steps, "combat", ruleCause("rr.step-6-4-3"));
}
