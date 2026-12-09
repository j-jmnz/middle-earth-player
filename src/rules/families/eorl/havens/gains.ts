// Rules: rr.resources, rr.framework-effects, faq.moving-resources-is-not-adding (data/rules/entries.json); ledger line 304105:A:1.
// The resources the heroes gained from player card effects this round, for Salvaged Supplies ("if none of your heroes gained any resources from player card effects this round"). Noted only in a game with a record that reads the condition
// `resourcesGained`; the resource phase's collection is a framework effect, and a resource from an encounter card is no player card effect, so neither is noted.
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { gameReads } from "../../../core/game-reads.ts";
import { addModifier } from "../../../core/modified-stat.ts";
import { isPlayerCard, printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged, modifierActive } from "../../../core/state.ts";

/** A player card's effect (the card `sourceId`) added resources to the hero's pool, or moved them to it: the hero holds `resourceGained` until the end of the round. */
export function noteGain(state: ScenarioState, heroId: string, sourceId: string | null, ctx: ReduceContext): ScenarioState {
  const source = sourceId ? state.cards[sourceId] : undefined;
  if (!source || flagged(state, heroId, "resourceGained") || !isPlayerCard(printedOf(ctx.cards, source.code)) || !gameReads(state, ctx, '"kind":"resourcesGained"')) return state;
  return addModifier(state, heroId, source.id, "resourceGained", 1, "endOfRound");
}

/** The condition `resourcesGained`: some hero the actor controls holds `resourceGained` (`is` true), or none does (`is` false). */
export function heroesGained(state: ScenarioState, actor: number, is: boolean): boolean {
  return (state.seats[actor]?.heroes ?? []).some((id) => flagged(state, id, "resourceGained")) === is;
}

/** A hero collected: the card `viaSource` made it collect (its whole gain), or each card that gives it an extra resource (`extraResource`) made that gain. The base collection of the resource phase is noted for none. */
export function noteCollected(state: ScenarioState, heroId: string, extra: number, viaSource: string | null, ctx: ReduceContext): ScenarioState {
  if (state.modifiers.length === 0 || !gameReads(state, ctx, '"kind":"resourcesGained"')) return state;
  let next = viaSource ? noteGain(state, heroId, viaSource, ctx) : state;
  if (extra <= 0) return next;
  for (const modifier of state.modifiers) if (modifier.stat === "extraResource" && modifier.instanceId === heroId && modifier.amount > 0 && modifierActive(state, modifier)) next = noteGain(next, heroId, modifier.sourceId, ctx);
  return next;
}
