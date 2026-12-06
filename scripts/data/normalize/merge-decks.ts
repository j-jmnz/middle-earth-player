// DragnCards' load lists: the main branch's, then A Long-extended Party's (a file of the `alep` branch holds the decks of one scenario, or an automation with none). The main branch keeps an empty
// stub of a key the alep branch fills (Q99.18, The Siege of Erebor), which the alep list replaces; a main list that deals cards is never replaced.
export function mergeDecks<Deck extends { cards: readonly unknown[] }>(branches: readonly Record<string, Deck>[]): Record<string, Deck> {
  const decks: Record<string, Deck> = {};
  for (const [at, branch] of branches.entries()) {
    for (const [key, deck] of Object.entries(branch)) {
      if (at > 0 && (decks[key]?.cards.length ?? 0) > 0) throw new Error(`DragnCards load list ${key} deals cards in the main branch and is in the alep branch too`);
      decks[key] = deck;
    }
  }
  return decks;
}
