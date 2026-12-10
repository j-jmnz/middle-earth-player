// The decks a product prints ready to play, for the run's "pre-built deck unchanged" fact (src/campaign/run-facts/run-setup.ts): the pre-built decks of data/decks/prebuilt.json
// and the two starter decks the campaign card prints (src/screens/deck/starter-decks.ts). Parsed on the first call, then kept.
import prebuiltJson from "../../../data/decks/prebuilt.json";
import type { KnownDeck } from "../../campaign/run-facts/run-setup";
import { prebuiltDecksSchema } from "../../catalog/prebuilt-deck";
import { STEALTH_ID, WISDOM_ID, starterDeck } from "../deck/starter-decks";

let known: readonly KnownDeck[] | null | undefined;

/** The known decks, or null when they could not be read (logged): a run is then written with no word on whether its deck was changed, so no feat of the deck is given from it. */
export function knownDecks(): readonly KnownDeck[] | null {
  if (known !== undefined) return known;
  try {
    known = [...prebuiltDecksSchema.parse(prebuiltJson), ...[STEALTH_ID, WISDOM_ID].map((id) => starterDeck(id))];
  } catch (error: unknown) {
    // The starter lists come from the Fellowship campaign's data: a build that lacks them cannot say a deck is unchanged, so it says nothing.
    console.warn(`The pre-built decks could not be listed (${error instanceof Error ? error.message : "unknown error"}); runs are written with no word on a changed deck`);
    known = null;
  }
  return known;
}
