// Rules: alep.cave, alep.caves-adjacent-connected, alep.caves-movement (data/rules/entries.json). The Caves Map of The Glittering Caves, types only; state.ts holds it as `caves`.

// The twelve caves in a grid of 4 columns by 3 rows (`cells`, row by row from the top left, the cave card ids) and the tokens on them. A token is held as the id of the cave card it stands on, never as a position, so a swap
// of two caves changes `cells` alone and every token, progress, damage and attachment goes with its card. `at`: the cave of each seat's token (null for an eliminated seat), `helm`: Helm Hammerhand's cave,
// `movedIn`: the round of each seat's last move (0 for none, so "has not moved this round" is `movedIn[seat] !== round`), `horn`: the cave Helm's Horn is attached to once stage 2A has run.
export type CavesState = {
  cells: readonly string[];
  at: readonly (string | null)[];
  helm: string | null;
  movedIn: readonly number[];
  horn: string | null;
  // Only while the Setup's swap turns run: the swaps made, the passes in a row and the turn counter (the seat to ask is the one `turn` names, counting from the first player). Absent once the tokens are placed.
  setup?: { swaps: number; passes: number; turn: number };
};
