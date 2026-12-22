// Rules: alep.turncoat-characters, alep.faq-turncoat-objective-allies (data/rules/entries.json); ledger line 308019:A:2. "If an attack by Orc-eyes would destroy a printed ally, that character gains turncoat instead": no damage is placed, the
// ally turns and engages its former controller. Damage a shadow effect deals is no attack damage and destroys as usual (docs/scenarios/fell-summer/strange-news-in-bree.md).
import { modifiedStat } from "../../../core/modified-stat.ts";
import { isAllyLike, printedOf } from "../../../core/printed.ts";
import { flagged, type ScenarioState } from "../../../core/state.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { turnCard } from "../../alep-standalone/mirror/ring.ts";

/** The combat.instead hook: the state with the ally turned, or null when this attack does not turn it. */
export function turnSlain(state: ScenarioState, enemyId: string, assigned: string, raw: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  if (!flagged(state, enemyId, "breeTurnsSlain")) return null;
  const card = state.cards[assigned];
  if (!card || !isAllyLike(printedOf(ctx.cards, card.code)) || card.damage + raw < modifiedStat(state, card, "hitPoints", ctx.cards)) return null;
  const turned = turnCard(state, assigned, ctx, steps);
  return turned === state ? null : turned;
}
