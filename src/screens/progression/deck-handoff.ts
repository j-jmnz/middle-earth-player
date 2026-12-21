// A new deck on its way back to the screen that asked for it (docs/design-system.md, Progression): the briefing's Build a new deck names its seat, the deck editor's first Save leaves the deck here,
// and the briefing takes it when it is shown again. One slot: a deck nobody took is dropped by the next ask.
type Handoff = { progression: string; seat: number; deckId: string | null };

let pending: Handoff | null = null;

/** The briefing asks for a new deck for a seat. */
export function askForDeck(progression: string, seat: number): void {
  pending = { progression, seat, deckId: null };
}

/** The editor's first Save of a new deck: the deck answers the ask, if one is open. */
export function answerWithDeck(deckId: string): void {
  if (pending && pending.deckId === null) pending = { ...pending, deckId };
}

/** The briefing takes the deck built for it, once; null when none was saved. An ask with no answer (the player left the editor) is dropped. */
export function takeDeck(progression: string): { seat: number; deckId: string } | null {
  const held = pending;
  if (!held || held.progression !== progression) return null;
  pending = null;
  return held.deckId === null ? null : { seat: held.seat, deckId: held.deckId };
}
