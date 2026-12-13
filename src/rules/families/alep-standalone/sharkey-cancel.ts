// Rules: alep.sharkey-deck (data/rules/entries.json); ledger line 500007:A:1. "Sharkey card effects cannot be canceled": while the table holds `sharkeyUncancelable`, no Response cancels the When Revealed effects of a card with the Trait Sharkey, nor the whole card's reveal (faq.cancel-encounter-card: a card's reveal is one of its effects).
import { printedOf } from "../../core/printed.ts";
import type { GameEvent, ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

/** Whether the cancel offered in this window is barred because the revealed card has the Trait Sharkey while Saruman holds the bar. */
export function sharkeyBarred(state: ScenarioState, event: GameEvent, ctx: ReduceContext): boolean {
  if ((event.trigger !== "whenRevealedPending" && event.trigger !== "encounterRevealed") || state.modifiers.length === 0 || !flagged(state, "table", "sharkeyUncancelable")) return false;
  const id = event.subject ?? event.cardId;
  return id != null && printedOf(ctx.cards, state.cards[id]?.code ?? "").traits.includes("Sharkey");
}
