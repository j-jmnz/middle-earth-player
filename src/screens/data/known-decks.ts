// The decks a product prints ready to play, for the run's "pre-built deck unchanged" fact (src/campaign/run-facts/run-setup.ts): the pre-built decks of data/decks/prebuilt.json
// and the two starter decks the campaign card prints (src/screens/deck/starter-decks.ts). Parsed on the first call, then kept.
import prebuiltJson from "../../../data/decks/prebuilt.json";
import type { KnownDeck } from "../../campaign/run-facts/run-setup";
import { prebuiltDecksSchema } from "../../catalog/prebuilt-deck";
import { STEALTH_ID, WISDOM_ID, starterDeck } from "../deck/starter-decks";

let known: readonly KnownDeck[] | null = null;

function starters(): KnownDeck[] {
  try {
    return [STEALTH_ID, WISDOM_ID].map((id) => starterDeck(id));
  } catch {
    // The starter lists come from the Fellowship campaign's data: a build that lacks them has none to compare.
    return [];
  }
}

export function knownDecks(): readonly KnownDeck[] {
  known ??= [...prebuiltDecksSchema.parse(prebuiltJson), ...starters()];
  return known;
}
