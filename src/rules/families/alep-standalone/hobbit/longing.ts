// Rules: alep.the-hobbit-boons-area (data/rules/entries.json); ledger lines 503023:A:1, 503023:A:2. Longing for Home: once it lies in a hand or a discard pile it attaches itself to the hero its owner controls with the highest Willpower, as a Condition
// attachment; the settle sweep does it, so a draw, a search and a discard all end the same way. The -2 Willpower and the shuffle back are the records of the card.
import { modifiedStat } from "../../../core/modified-stat.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay, updateCard } from "../../../core/state.ts";
import { attachTo, moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { LONGING } from "./boons.ts";

/** The hero the owner controls with the highest Willpower now (the first of those tied, in play order), or null with no hero. */
function bestHero(state: ScenarioState, seat: number, ctx: ReduceContext): string | null {
  let best: string | null = null;
  let top = -1;
  for (const card of Object.values(state.cards)) {
    if (card.controller !== seat || !inPlay(card.zone) || card.asAttachment != null || printedOf(ctx.cards, card.code).type !== "hero") continue;
    const power = modifiedStat(state, card, "willpower", ctx.cards);
    if (power > top) {
      best = card.id;
      top = power;
    }
  }
  return best;
}

/** The settle sweep: each Longing for Home in a hand or a discard pile attaches to the hero its owner controls with the highest Willpower. */
export function longingSweep(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (state.hobbit == null) return state;
  let next = state;
  for (const card of Object.values(state.cards)) {
    const seat = card.owner ?? card.controller;
    if (card.code !== LONGING || (card.zone !== "hand" && card.zone !== "discard") || seat == null) continue;
    const host = bestHero(next, seat, ctx);
    if (host != null) next = updateCard(attachTo(moveCard(next, card.id, { zone: "attached" }), card.id, host), card.id, { face: "up", asAttachment: true, controller: seat });
  }
  return next;
}
