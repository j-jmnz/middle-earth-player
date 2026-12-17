import { wordsNow, type Words } from "../../../ui/words";


/** The fold of the moves above the eight shown: how many earlier moves there were. */
export const earlierMoves = (count: number, w: Words = wordsNow()): string => w.onSiEarlierMoves({ count });

/** The head over the title: where the table stands now. Null in the setup, which has no round. */
export const sinceKicker = (round: number, phase: string, w: Words = wordsNow()): string | null => (round >= 1 ? w.onSiSinceKicker({ round, phase }) : null);

/** The last line: the dock's title, and "Your decision: " before it when the table asks the player (the other player's wait already says whose it is). */
export const sinceAsk = (ask: string, mine: boolean, w: Words = wordsNow()): string => w.onSiSinceAsk({ ask, mine });

/** What a screen reader hears for the sheet: the title and how many moves it lists. */
export const sinceLabel = (count: number, w: Words = wordsNow()): string => w.onSiSinceLabel({ count });
