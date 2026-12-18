// The words of the decision cue and the turn mark (docs/design-system.md, Online play; docs/architecture.md, Online session, The decision cue). Plain functions of their inputs, so a test reads
// each one. The words of the other player's move are the table's own (`src/play/store/intent-words.ts`); nothing here words a card.
import type { PlayerIntent, ScenarioState } from "../../../play/store/store";
import { intentWords } from "../../../play/store/intent-words";
import { wordsNow, type Words } from "../../../ui/words";

/** The line at the top of the play area: the head, then the other player's last move when it has words. */
export const cueLine = (other: string, move: string | null, w: Words = wordsNow()): string => (move === null ? w.onDeCueTitle : `${w.onDeCueTitle} · ${other}: ${move}`);

/** The tab's title while the window is hidden and the decision waits. */
export const tabTitle = (scenario: string, w: Words = wordsNow()): string => `${w.onDeCueTitle} · ${scenario}`;

/** The body of the system notification. */
export const noticeBody = (other: string, move: string | null, w: Words = wordsNow()): string => w.onDeNoticeBody({ other, move });

/** What a screen reader hears of the player's own segment of the turn mark, and of the other player's: the name, and that the table waits for them. */
export const turnYouLabel = (lit: boolean, w: Words = wordsNow()): string => (lit ? w.onDeTurnYouLit : w.onDeTurnYou);
export const turnOtherLabel = (other: string, lit: boolean, w: Words = wordsNow()): string => w.onDeTurnOtherLabel({ other, lit });

/** The other player's move in the table's own words (the banner's after an Undo), or null for an intent the table has no words for. `before` is the table the move was made on. */
export function moveWordsOf(intent: PlayerIntent, card: (cardId: string) => string, before?: ScenarioState): string | null {
  const words = intentWords(intent, card, before);
  return words === "Your last choice" ? null : words;
}
