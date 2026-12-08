// The least number of cards a deck needs to be ready where its contract sets none (docs/brief.md, Deckbuilding): the Rules Reference's
// 50 (rr.deckbuilding), 30 while the Casual deck size setting is on, and none for a deck that is equal to a list an official product
// prints (the Learn to Play's core decks have 47 cards).
import { useStore } from "zustand";

import { CASUAL_DECK_MINIMUM, DECK_MINIMUM } from "../../catalog/deck-save";
import { tableSettings } from "../../ui/table-settings";
import { prebuiltDecks } from "./import";

type Listed = { heroes: readonly string[]; cards: readonly { code: string; count: number }[] };

// A deck as one string: its heroes and its cards with their counts, each in code order.
function listKey(deck: Listed): string {
  const counts = new Map<string, number>();
  for (const card of deck.cards) counts.set(card.code, (counts.get(card.code) ?? 0) + card.count);
  const cards = [...counts].sort(([left], [right]) => left.localeCompare(right)).map(([code, count]) => `${code}:${count}`);
  return `${[...deck.heroes].sort().join(",")}|${cards.join(",")}`;
}

let printed: ReadonlySet<string> | null = null;

/** Whether the deck's heroes and cards are those of a pre-built deck (data/decks/prebuilt.json), copy for copy. The side deck is not compared. */
export function isPrintedList(deck: Listed): boolean {
  printed ??= new Set(prebuiltDecks().map(listKey));
  return printed.has(listKey(deck));
}

/** The deck's minimum: none for a printed list, else 30 with Casual deck size on (`casual`) and 50 with it off. */
export function deckMinimum(deck: Listed, casual: boolean): number {
  if (isPrintedList(deck)) return 0;
  return casual ? CASUAL_DECK_MINIMUM : DECK_MINIMUM;
}

/** The minimum a briefing seat carries: only one under 50, so a loadout of a 50-card deck is stored as it always was (BriefingSeat). */
export function seatMinimum(deck: Listed | undefined, casual: boolean): { minimum?: number } {
  const minimum = deck ? deckMinimum(deck, casual) : DECK_MINIMUM;
  return minimum < DECK_MINIMUM ? { minimum } : {};
}

/** Whether the Casual deck size setting is on. */
export function useCasualDecks(): boolean {
  return useStore(tableSettings, (state) => state.settings.casualDecks);
}
