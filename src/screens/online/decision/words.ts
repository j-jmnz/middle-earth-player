// The words of the decision cue and the turn mark (docs/design-system.md, Online play, The turn mark and the decision cue; docs/architecture.md, Online session, The decision cue). Plain functions of their inputs, so a test reads
// each one. The words of the other player's move are the table's own (`src/play/store/intent-words.ts`); nothing here words a card.
import type { PlayerIntent, ScenarioState } from "../../../play/store/store";
import { intentWords } from "../../../play/store/intent-words";

/** The head of the line at the top of the play area, and of the tab's title. */
export const CUE_TITLE = "Your decision";
/** The player's own name in the turn mark. */
export const TURN_YOU = "You";
/** The other player, when the room has not given a name yet. */
export const OTHER_PLAYER = "The other player";

/** The line at the top of the play area: the head, then the other player's last move when it has words. */
export const cueLine = (other: string, move: string | null): string => (move === null ? CUE_TITLE : `${CUE_TITLE} · ${other}: ${move}`);

/** The tab's title while the window is hidden and the decision waits. */
export const tabTitle = (scenario: string): string => `${CUE_TITLE} · ${scenario}`;

/** The body of the system notification. */
export const noticeBody = (other: string, move: string | null): string => (move === null ? `${other} made a move. The table waits for you.` : `${other}: ${move}`);

/** What a screen reader hears of the player's own segment of the turn mark, and of the other player's: the name, and that the table waits for them. */
export const turnYouLabel = (lit: boolean): string => (lit ? `${TURN_YOU}, your decision` : TURN_YOU);
export const turnOtherLabel = (other: string, lit: boolean): string => (lit ? `${other}, deciding` : other);

/** The other player's move in the table's own words (the banner's after an Undo), or null for an intent the table has no words for. `before` is the table the move was made on. */
export function moveWordsOf(intent: PlayerIntent, card: (cardId: string) => string, before?: ScenarioState): string | null {
  const words = intentWords(intent, card, before);
  return words === "Your last choice" ? null : words;
}
