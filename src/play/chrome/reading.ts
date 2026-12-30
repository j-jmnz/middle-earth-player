// The one reading layer over the table (phase 21): the threat panel (a tap on a dial), the cards that make up the staging threat (a tap on the quest meter), the Island Map (the chip beside the dials), a scenario dial's lists (the Investigation List), the Pauses panel (the rail, the menu's row), the table
// settings (the menu's row; `music`: Music for this scenario, opened from them), a discard pile's list, the victory display's list, a row's list (the fold stack, row-fold.ts), a deck's list (a tap on the player deck or the encounter deck, store/deck-contents.ts), the cards the player knows on top of a deck (the same tap while there are any, store/seen-top.ts; `known`: the deck's list opened from them), the set-aside cards' list (the menu's row) and this round's log. One at a time: opening one replaces the last. The
// panels close on a tap outside; Back closes it before it folds the tray (back.ts).
import type { ListedDeck } from "../store/deck-contents.ts";
import type { PileId } from "../store/selectors.ts";

// `seat`: whose pile or row it is, at the table that shows both players (docs/design-system-table.md, Both players); unset, the shown seat's.
export type Reading = { kind: "threat"; seat: number } | { kind: "pauses" } | { kind: "settings"; music?: true } | { kind: "pile"; pile: PileId; seat?: number } | { kind: "row"; row: "staging" | "engaged"; seat?: number } | { kind: "log"; latest?: boolean } | { kind: "island" } | { kind: "dial"; id: string } | { kind: "stagingThreat" } | { kind: "setAside" } | { kind: "deckList"; deck: ListedDeck; known?: true; seat?: number } | { kind: "deckTop"; deck: ListedDeck; seat?: number };

/** What Back leaves open: the table settings under their Music for this scenario, the known cards of a deck under the deck list opened from them, and nothing under any other panel. */
export function readingBack(now: Reading | null): Reading | null {
  if (now?.kind === "deckList" && now.known) return { kind: "deckTop", deck: now.deck, seat: now.seat };
  return now?.kind === "settings" && now.music ? { kind: "settings" } : null;
}

/** What a request to open `next` leaves open. The rail toggles: a second tap on it closes the Pauses panel. */
export function openReading(now: Reading | null, next: Reading): Reading | null {
  if (now?.kind === "pauses" && next.kind === "pauses") return null;
  return next;
}
