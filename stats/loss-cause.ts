// How a lost game ended, as the closed word a game row carries (stats/report-schema.ts). The app stores the loss as a sentence (the engine's reason, `src/campaign/runs.ts`); the account server reads that
// sentence from an online save and the app's own client reads it from the run, so both map it with this one function. `causeGroup` (src/campaign/profile/endings.ts) groups the Profile's causes with it too.
// This file imports nothing from src/ and no Worker module: `src/` may import it, the Workers may not import `src/`.
import type { LOSS_CAUSES } from "./ids.generated.ts";

export type LossCause = (typeof LOSS_CAUSES)[number];

/** The engine's reason for the last seat's elimination (`NO_SEATS_REMAIN`, src/rules/core/eliminate.ts; a test holds the two equal). It leads the stored sentence of a game that ended that way. */
export const NO_SEATS_REMAIN_WORDS = "No seats remain";
/** The engine's reason when the players resign (`PLAYERS_RESIGNED`, src/rules/core/eliminate.ts; a test holds the two equal). */
export const RESIGNED_WORDS = "The players resigned";
/** The screens' words for it (`EVERY_PLAYER_ELIMINATED`, src/rules/core/elimination-words.ts; a test holds the two equal). */
export const EVERY_PLAYER_WORDS = "Every player is eliminated";

/**
 * The word for a stored loss sentence: `threat` when a seat's threat reached the elimination level (a sentence that names it, "Every player is eliminated. Player 1's threat reached 50." too), `heroes` when a
 * seat's last hero was destroyed, `defeat` when every player was eliminated with no cause named, `resigned` when the players resigned, and `quest` for any other sentence (a quest card's own loss line).
 */
export function lossCauseOf(sentence: string): LossCause {
  if (/threat reached/i.test(sentence)) return "threat";
  if (/last hero was destroyed/i.test(sentence)) return "heroes";
  if (sentence.startsWith(RESIGNED_WORDS)) return "resigned";
  return sentence.startsWith(NO_SEATS_REMAIN_WORDS) || sentence.startsWith(EVERY_PLAYER_WORDS) ? "defeat" : "quest";
}
