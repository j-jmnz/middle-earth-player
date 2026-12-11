// Rules: rr.shadow-effects, rr.forced (data/rules/entries.json); ledger line 301020:A:1.
//
// "When The Spy Master is dealt a shadow card with no shadow effect" (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Readings, 301020:A:1): the check is made as a shadow card is revealed in the attack.
// The attack waits for the Forced effect that hears it, then goes on, so the shadow card the effect deals is revealed in its turn and may be blank too. The other card of the event is the defending character.
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import { gameReads } from "../../core/game-reads.ts";
import { holdAttack, queueHeard } from "../defense/listen.ts";

// The state with the attack held while the Forced effects of `blankShadowRevealed` resolve, or null when the shadow card has an effect or no card hears the trigger.
export function blankShadowHeld(state: ScenarioState, shadowId: string | null | undefined, ctx: ReduceContext): ScenarioState | null {
  const attack = state.pendingAttack;
  const shadow = shadowId ? state.cards[shadowId] : undefined;
  if (!attack || !shadow || !gameReads(state, ctx, '"blankShadowRevealed"')) return null;
  if (ctx.effects.some((effect) => effect.cardCode === shadow.code && effect.timing === "shadow")) return null;
  const defender = attack.defenderId && !attack.undefended ? { other: attack.defenderId } : {};
  const queued = queueHeard(state, ctx, { trigger: "blankShadowRevealed", seat: attack.seat, cardId: attack.enemyId, subject: attack.enemyId, ...defender });
  return holdAttack(queued, ctx, "shadow", ["blankShadowRevealed"]);
}
