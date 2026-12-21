// Rules: alep.the-hobbit-boons-area, alep.the-hobbit-letter-b, alep.the-hobbit-stages, alep.faq-the-hobbit-riddles-examples (data/rules/entries.json); ledger lines 503001:A:1, 503003:A:1, 503003:A:2, 503041:A:1, 503006:B:3 (docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Table).
// The words of the pieces The Hobbit's records create (hobbit.ts beside it): the boons area and the letter B, the five stage piles, the Riddle Deck and the letters of a riddle in progress. Pure.
import { plural } from "../../words/list.ts";

/** The note of the Boons dial: what B is and the numbers the cards read it at. */
export const boonsWords = (count: number): string =>
  `${plural(count, "boon", "boons")} in the boons area: B is ${count}. Cards read B at 4 or more (Roaring Pines, Battle Warg, Mountain Warg) and at 6 or more (Lazy Lob, Dark Dense Cobwebs). With 10 or more at the end of The Battle of the Five Armies, each player earns the right to put Master Burglar in play in later scenarios. The first player can use the Actions of the boons.`;

/** The words that say what the dial's ring is counting toward. */
export const boonsLimitWords = (): string => "10 boons let each player put Master Burglar in play in later scenarios";

/** One line of the boons list: the boon, and "exhausted" when it is. */
export const boonLine = (name: string, exhausted: boolean): string => (exhausted ? `${name} (exhausted)` : name);

/** The note of the Piles dial: the stage piles lie faceup out of play, and We Must Away takes the next one. */
export const pilesWords = (cards: number, next: number | null): string =>
  `${plural(cards, "card", "cards")} wait in the stage piles, faceup and out of play.${next == null ? "" : ` When the players advance, We Must Away takes the Stage ${next} pile into the encounter deck.`}`;

/** One line of the piles list. */
export const pileLine = (stage: number, cards: number): string => `Stage ${stage}: ${plural(cards, "card", "cards")}`;

/** The note of the Riddles dial: the Riddle cards in the victory display against the 5 that earn He that Walks Unseen, and the 2 or fewer that lose. */
export const riddlesWords = (won: number, left: number): string =>
  `${plural(won, "Riddle card", "Riddle cards")} in the victory display and ${left} left in the Riddle Deck. At the end of the planning phase, 2 or fewer lose the game and 5 earn He that Walks Unseen.`;

/** The warning of the Riddles dial in the planning phase: ending it now loses the game (the Riddle Deck exists and 2 or fewer Riddle cards are won, 503003:A:2). */
export const riddlesLostWords = (): string => "Ending planning now loses the game: 2 or fewer Riddle cards are won.";

/** The caution of the Riddles dial before the planning phase: the players need 3 Riddle cards by its end. */
export const riddlesNearWords = (won: number): string => `Win ${3 - won} more Riddle ${3 - won === 1 ? "card" : "cards"} before the end of the planning phase, or the players lose.`;

/** The lines of the Riddles panel: the Riddle Deck's size and the Riddle cards won. */
export const riddlesLines = (won: number, left: number): readonly string[] => [`In the victory display: ${won} of 5`, `Left in the Riddle Deck: ${left}`];

/** The letters of a riddle in progress: the title, and how many letters the exhausted cards still lack. */
export const attemptWords = (title: string, missing: number): string =>
  `Spelling "${title}": the cards exhausted so far ${missing === 0 ? "give every letter" : `lack ${plural(missing, "letter", "letters")}`}. Each letter missing raises the player's threat by 1.`;

/** What a screen reader hears of the Piles panel. */
export const pilesSaid = (lines: readonly string[]): string => `Stage piles. ${lines.join(". ")}`;
