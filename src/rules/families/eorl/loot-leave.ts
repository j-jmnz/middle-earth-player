// Rules: alep.loot-piles (data/rules/entries.json).
// A pile whose holder left play (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md, Loot piles, The holder leaves play): the cards stay under it while the Forced effects that hear its leaving resolve (Plundered Goods, 300048:A:2), then the cards that remain go to their owners'
// discard piles. An enemy returned to the staging area has not left play, and keeps its pile. A game with no Looter enemy has no pile, so this stops at its first check.
import type { PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay } from "../../core/state.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { leavePile } from "./loot.ts";

const WITH_LOOTER = new WeakMap<ReadonlyMap<string, PrintedCard>, boolean>();

/** Whether the game deals a card with the looter keyword (read once for a table of printed cards). */
function dealsLooter(cards: ReadonlyMap<string, PrintedCard>): boolean {
  let found = WITH_LOOTER.get(cards);
  if (found === undefined) {
    found = [...cards.values()].some((card) => card.keywords.looter != null);
    WITH_LOOTER.set(cards, found);
  }
  return found;
}

/** The settle hook: the pile cards whose holder is out of play go to their owners' discard piles once nothing waits to hear that the holder left. */
export function orphanPiles(state: ScenarioState, ctx: ReduceContext, _steps: EngineStep[]): ScenarioState {
  if (!dealsLooter(ctx.cards) || state.stack.length > 0 || (state.pendingEvents?.length ?? 0) > 0) return state;
  let next = state;
  for (const card of Object.values(state.cards)) {
    if (card.loot !== true || card.zone !== "under") continue;
    const host = card.host == null ? undefined : state.cards[card.host];
    if (!host || !inPlay(host.zone)) next = leavePile(next, card.id, "discard");
  }
  return next;
}
