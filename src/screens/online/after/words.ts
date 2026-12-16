// The words of what the result offers after an online game (docs/design-system.md, Online play, After the game; docs/plans/online-ux.md, 9): the choices of Play again, the line that tells the other player what was chosen, and the
// thanks. The room holds the ids of a thanks only (`protocol/after.ts`); every word is here.
import type { Thanks } from "../../../campaign/online/protocol";

export const AGAIN_NEXT = "The next scenario";
export const AGAIN_SAME = "The same scenario";
export const AGAIN_HARDER = "The same scenario, harder";
export const KEEP_DECKS = "Keep the same decks";
export const KEEP_DECKS_HINT = "Each player's deck goes to the new table. Each player still taps Ready.";
export const AGAIN_NOT_NOW = "Not now";
export const AGAIN_SHEET_CLOSE = "Close Play again";

/** The sheet's title. */
export const againSheetTitle = (name: string): string => `Play again with ${name}`;
/** The line under a choice: the scenario and the difficulty it opens. */
export const againChoiceLine = (scenario: string, difficulty: string): string => `${scenario} · ${difficulty}`;
/** The primary button names the choice. */
export const playChoiceNext = (scenario: string): string => `Play ${scenario}`;
export const playChoiceSame = (scenario: string): string => `Play ${scenario} again`;
export const playChoiceHarder = (scenario: string, difficulty: string): string => `Play ${scenario} on ${difficulty}`;

/** The other player's result: what the player who opened the new table chose, on the line above Join the new table. */
export const againChosen = (scenario: string, difficulty: string, keep: boolean): string => `${scenario} · ${difficulty}${keep ? " · Same decks" : ""}`;

export const THANKS_WORDS: Readonly<Record<Thanks, string>> = { goodPartner: "Good partner", goodPlans: "Good plans", patientTeacher: "Patient teacher" };
export const thankTitle = (name: string): string => `Thank ${name}`;
export const thankNote = (name: string): string => `${name} sees your thanks. No player sees a bad mark.`;
export const THANKS_GROUP = "Thanks";
/** What the player sent: it stays and cannot be changed. */
export const thankSent = (name: string, say: Thanks): string => `You thanked ${name}: ${THANKS_WORDS[say]}.`;
/** What the other player sent: on the result, and as a line on the finished table's row. */
export const thankedYou = (name: string, say: Thanks): string => `${name} thanks you: ${THANKS_WORDS[say]}.`;
