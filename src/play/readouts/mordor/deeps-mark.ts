// Rules: rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 22101:A:1, 22101:A:2. The count of the facedown cards a Hideous Deeps holds, as the small pill the card wears on the table ("3 under"). The engine decided the cards (`cardsUnder`); nothing here changes one.
import type { UnderMark } from "../../cards/card-effects.ts";
import { cardsUnder } from "../../../rules/core/zones.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

const HIDEOUS_DEEPS = "22101";

/** The pill of a Hideous Deeps that holds cards of the players' decks, or null for any other card and for a Deeps that holds none. */
export function deepsMark(game: ScenarioState, cardId: string): UnderMark | null {
  if (game.scenarioId !== "under-the-ash-mountains" || game.cards[cardId]?.code !== HIDEOUS_DEEPS) return null;
  const held = cardsUnder(game, cardId).filter((id) => game.cards[id]?.owner != null && game.cards[id]?.stackedAt != null).length;
  return held === 0 ? null : { text: `${held} under`, loses: false, speech: `${held} ${held === 1 ? "card" : "cards"} facedown under it`, count: held };
}
