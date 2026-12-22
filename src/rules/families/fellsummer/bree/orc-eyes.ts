// Rules: alep.turncoat-characters, alep.faq-turncoat-objective-allies, rr.cancel, rr.replacement-effects (data/rules/entries.json); ledger line 308019:A:2. "If an attack by Orc-eyes would destroy a printed ally, that character gains turncoat instead": the damage is placed as
// any attack's is, so its cancels and caps come first; an ally it still destroys turns at that moment and engages its former controller. One that takes no damage or survives stays. Damage a shadow effect deals is no attack damage and destroys as usual
// (docs/scenarios/fell-summer/strange-news-in-bree.md). The mark on the ally is read where it would be destroyed (core/destroy.ts).
import { modifiedStat } from "../../../core/modified-stat.ts";
import { isAllyLike, printedOf, type PrintedCard } from "../../../core/printed.ts";
import { flagged, inPlay, modifierActive, type CardInstance, type ScenarioState } from "../../../core/state.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { turnNow, turnsOutOfTheGame } from "../../alep-standalone/mirror/ring.ts";

const MARK = "breeTurnsWhenDestroyed";
// The mark's amount: the turned ally leaves the game when it leaves play (alep.turncoat-characters, alep.faq-turncoat-encounter-keyword).
const REMOVED = 2;

/** Before the attack's damage is placed on `target`: a printed ally that Orc-eyes attacks is marked, until it survives the damage or the attack ends. */
export function markTurning(state: ScenarioState, enemyId: string, target: string, ctx: ReduceContext): ScenarioState {
  const card = state.cards[target];
  if (!card || !flagged(state, enemyId, "breeTurnsSlain") || !isAllyLike(printedOf(ctx.cards, card.code))) return state;
  const amount = turnsOutOfTheGame(card.code, ctx) ? REMOVED : 1;
  return { ...state, modifiers: [...state.modifiers, { instanceId: target, sourceId: enemyId, stat: MARK, amount, until: "endOfAttack" }] };
}

/** After the damage: the mark stays only on an ally the damage would destroy, whose Responses that cancel it are still to come (damageHeld). */
export function unmarkSurvivor(state: ScenarioState, target: string, cards: ReadonlyMap<string, PrintedCard>): ScenarioState {
  const card = state.cards[target];
  if (!card || !state.modifiers.some((one) => one.instanceId === target && one.stat === MARK)) return state;
  if (inPlay(card.zone) && card.damage >= modifiedStat(state, card, "hitPoints", cards)) return state;
  return { ...state, modifiers: state.modifiers.filter((one) => !(one.instanceId === target && one.stat === MARK)) };
}

/** The ally about to be destroyed gains turncoat instead, or null for any other card. */
export function turnInsteadOfDestroyed(state: ScenarioState, instance: CardInstance, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[]): ScenarioState | null {
  const mark = state.modifiers.find((one) => one.instanceId === instance.id && one.stat === MARK && modifierActive(state, one));
  if (!mark) return null;
  const turned = turnNow(state, instance.id, mark.amount === REMOVED, cards, steps);
  return turned === state ? null : turned;
}
