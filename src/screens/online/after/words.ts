// The words of what the result offers after an online game (docs/design-system.md, Online play, After the game): the choices of Play again, the line that tells the other player what was chosen, and the
// thanks. The room holds the ids of a thanks only (`protocol/after.ts`); every word is here.
import type { Thanks } from "../../../campaign/online/protocol";
import { wordsNow, type Words } from "../../../ui/words";

/** The sheet's title. */
export const againSheetTitle = (name: string, w: Words = wordsNow()): string => w.onAfAgainSheetTitle({ name });
/** The line under a choice: the scenario and the difficulty it opens. */
export const againChoiceLine = (scenario: string, difficulty: string, w: Words = wordsNow()): string => w.onAfAgainChoiceLine({ scenario, difficulty });
/** The primary button names the choice. */
export const playChoiceNext = (scenario: string, w: Words = wordsNow()): string => w.onAfPlayChoiceNext({ scenario });
export const playChoiceSame = (scenario: string, w: Words = wordsNow()): string => w.onAfPlayChoiceSame({ scenario });
export const playChoiceHarder = (scenario: string, difficulty: string, w: Words = wordsNow()): string => w.onAfPlayChoiceHarder({ scenario, difficulty });

/** The other player's result: what the player who opened the new table chose, on the line above Join the new table. */
export const againChosen = (scenario: string, difficulty: string, keep: boolean, w: Words = wordsNow()): string => w.onAfAgainChosen({ scenario, difficulty, keep });

export const thanksWords = (w: Words = wordsNow()): Readonly<Record<Thanks, string>> => ({ goodPartner: w.onAfThanksGoodPartner, goodPlans: w.onAfThanksGoodPlans, patientTeacher: w.onAfThanksPatientTeacher });
export const thankTitle = (name: string, w: Words = wordsNow()): string => w.onAfThankTitle({ name });
export const thankNote = (name: string, w: Words = wordsNow()): string => w.onAfThankNote({ name });
/** What the player sent: it stays and cannot be changed. */
export const thankSent = (name: string, say: Thanks, w: Words = wordsNow()): string => w.onAfThankSent({ name, say: thanksWords(w)[say] });
/** What the other player sent: on the result, and as a line on the finished table's row. */
export const thankedYou = (name: string, say: Thanks, w: Words = wordsNow()): string => w.onAfThankedYou({ name, say: thanksWords(w)[say] });
