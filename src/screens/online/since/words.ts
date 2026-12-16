// The words of Since your last move (docs/design-system.md, Online play, Since your last move; docs/plans/online-ux.md, 6). The lines of the moves are the table's own words (`decision/words.ts`, `moveWordsOf`); only the sheet's own
// text is written here. Plain strings and functions, so a test reads each one.
export const SINCE_TITLE = "Since your last move";
export const SINCE_SHOW = "Show the table";
export const SINCE_SHOW_HINT = "Closes the list of moves and shows the table";

/** The fold of the moves above the eight shown: how many earlier moves there were. */
export const earlierMoves = (count: number): string => (count === 1 ? "and 1 earlier move" : `and ${count} earlier moves`);

/** The head over the title: where the table stands now. Null in the setup, which has no round. */
export const sinceKicker = (round: number, phase: string): string | null => (round >= 1 ? `Round ${round} · ${phase}` : null);

/** The last line: the dock's title, and "Your decision: " before it when the table asks the player (the other player's wait already says whose it is). */
export const sinceAsk = (ask: string, mine: boolean): string => (mine ? `Your decision: ${ask}` : ask);

/** What a screen reader hears for the sheet: the title and how many moves it lists. */
export const sinceLabel = (count: number): string => (count === 1 ? `${SINCE_TITLE}, 1 move` : `${SINCE_TITLE}, ${count} moves`);
