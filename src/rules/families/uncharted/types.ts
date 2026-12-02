// Rules: dcce.uncharted, dcce.uncharted-deck, dcce.island-map (data/rules/entries.json). The uncharted family's state, types only; state.ts holds it as `uncharted`.

// The Uncharted deck (top card first) and the codes of the double-sided locations that are shuffled back into it when they would be discarded. Present only in a game that deals an Uncharted deck.
// `island`: the Island Map a Setup laid out of the dealt locations (families/island/map.ts).
// `pairs`: the Underwater side of a double-sided card dealt apart from the deck (the set-aside Shrine to Morgoth, 12094 over 12095), by the code of the side it is dealt on (dcce.grotto-deck).
// `grotto`: the deck is the Grotto deck, its cards Grotto side up with their top card's Grotto side free to look at; the table names it so (dcce.grotto-deck), not the Uncharted deck.
export type UnchartedState = { deck: readonly string[]; codes: readonly string[]; island?: IslandState; pairs?: Readonly<Record<string, string>>; grotto?: true };

// The Island Map (dcce.island-map): the fifteen locations in a grid of three rows by five columns, row by row from the top left, and the last travel on it (the cells it left and reached), which "when you
// travel to the right" reads until the next one, and the cells the players have traveled from, which are explored (dcce.exploration); a cell flipped over and never left (the second corner) is only revealed.
// `cols`: the columns of a map wider than five (six with the Edge of the Temple locations of the Temple of the Deceived Nightmare deck), absent for the usual five.
export type IslandState = { cells: readonly string[]; cols?: number; moved?: { from: string; to: string }; explored?: readonly string[] };
