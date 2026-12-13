// Rules: alep.sharkey-deck (data/rules/entries.json); ledger lines 500007:A:1, 501051:A:3. "Sharkey card effects cannot be canceled": while the table holds `sharkeyUncancelable`, no Response cancels the When Revealed effects of a card with the Trait Sharkey, nor the whole card's reveal (faq.cancel-encounter-card: a card's reveal is one of its effects).
import { printedOf } from "../../core/printed.ts";
import type { GameEvent, ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

/** Whether the cancel offered in this window is barred: the revealed card has the Trait Sharkey while Saruman holds the bar, or the Trait Black Speech while Mordor (501051:A:3) holds it (the Shadow window is not covered: its event names no shadow card). */
export function sharkeyBarred(state: ScenarioState, event: GameEvent, ctx: ReduceContext): boolean {
  if ((event.trigger !== "whenRevealedPending" && event.trigger !== "encounterRevealed") || state.modifiers.length === 0) return false;
  const sharkey = flagged(state, "table", "sharkeyUncancelable");
  const blackSpeech = flagged(state, "table", "blackSpeechUncancelable");
  if (!sharkey && !blackSpeech) return false;
  const id = event.subject ?? event.cardId;
  const traits = id != null ? printedOf(ctx.cards, state.cards[id]?.code ?? "").traits : [];
  return (sharkey && traits.includes("Sharkey")) || (blackSpeech && traits.includes("Black Speech"));
}
