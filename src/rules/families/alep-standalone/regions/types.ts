// Rules: alep.middle-earth-map, alep.exploring-middle-earth (data/rules/entries.json). The Middle-earth Map of The Nine are Abroad, types only; state.ts holds it as `regions`.

/** The eight directions a card names from the group's current region ("the region east or west of your current region"). */
export type Direction = "north" | "south" | "east" | "west" | "northeast" | "southeast" | "southwest" | "northwest";

/** A card that lies beside the map, off the grid: Charter the Dream-chaser west of Harlindon, Mordor east of Gondor, Rhûn east of Rohan. */
export type Beside = { region: string; side: "west" | "east" };

// The ten regions in a grid of 3 columns by 4 rows (`cells`, row by row from the top left; a gap is null), each held as the id of its card, so a token or a card on a region goes with the card.
// `current`: the region the group's mark lies on. `at`: the region each card in the staging area lies on (a card id has no entry while it lies on none). `beside` and `between`: the cards off the grid, by the region and side or by the two regions
// whose border they lie on (the table reads them, `between` for the moves of the mark). The enemies that were on the current region at any point of this round (they may be optionally engaged and make engagement checks) hold the flag `regionMet`
// and the table holds `regionMoved` once the free move of the round is used, both until the end of the round. `easy`: the game plays on Easy (the move costs 1 progress and each player may ready a character after a location is explored). `aside`: the cards set aside while rumors are investigated. `nazgul`: the Nazgûl enemies
// stage 1B placed, in the order placed (the last is the one that "entered play last"). `investigating`: while rumors are investigated, how many characters were exhausted.
export type RegionState = {
  cells: readonly (string | null)[];
  current: string | null;
  at: Readonly<Record<string, string>>;
  beside: Readonly<Record<string, Beside>>;
  between: Readonly<Record<string, readonly [string, string]>>;
  easy: boolean;
  aside: readonly string[];
  nazgul: readonly string[];
  // Only while the group investigates rumors: the characters exhausted so far (the group may stop after one).
  investigating?: number;
};
