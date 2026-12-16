// The deck each table of this app run was last picked with (docs/architecture.md, Online session, The screens): the host's choice in the briefing reaches the waiting room that opens next, which shows it picked. Held in
// memory only; a waiting room opened again after the app restarted asks for the deck again, and the room keeps the one it has. `kept` marks a deck that came from Play again with Keep the same decks: the waiting room sends it
// once it passed the new scenario's check, and shows the picker when it did not.
type Held = { deckId: string | null; ringBearer: string | null; kept: boolean };
const held = new Map<string, Held>();

export const rememberDeck = (code: string, deckId: string | null, ringBearer: string | null, kept = false): void => void held.set(code, { deckId, ringBearer, kept });

export const chosenDeck = (code: string): Held | null => held.get(code) ?? null;

export const forgetDeck = (code: string): void => void held.delete(code);

/** Carries the deck this device picked for `from` to the table `to` (Play again with Keep the same decks). Nothing moves when the device picked no saved deck for `from`. */
export function carryDeck(from: string, to: string): boolean {
  const deck = held.get(from);
  if (deck === undefined || deck.deckId === null) return false;
  held.set(to, { ...deck, kept: true });
  return true;
}
