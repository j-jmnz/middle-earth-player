// Rules: rr.discard-pile-and-victory-display, rr.cannot (data/rules/entries.json); ledger lines 22106:B:1, 22107:B:1 (docs/scenarios/vengeance-of-mordor/under-the-ash-mountains.md, Data).
// "Event cards cannot shuffle cards from a player's discard pile into his deck": while the table holds `noEventShuffle`, an event card's effect leaves the discard pile where it is. Quest and encounter effects (Overwhelming Darkness, 22094:A:2) are not event cards and still shuffle.
import type { ReduceContext } from "../../interpret/interpret.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";

/** Whether the source of a discard-into-deck shuffle is an event card while the table holds `noEventShuffle` (families/deck/moves.ts shuffleDiscardIn calls it; any other game returns at the flag check). */
export function eventShuffleBarred(state: ScenarioState, sourceId: string | null, ctx: Pick<ReduceContext, "cards">): boolean {
  if (state.modifiers.length === 0 || sourceId == null || !flagged(state, "table", "noEventShuffle")) return false;
  const source = state.cards[sourceId];
  return source != null && printedOf(ctx.cards, source.code).type === "event";
}
