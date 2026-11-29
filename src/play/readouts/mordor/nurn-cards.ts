// Rules: rr.in-play-and-out-of-play, rr.reveal (data/rules/entries.json); ledger lines 22159:A:1, 22161:A:1, 22161:A:2, 22149:A:1 (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Table).
// What a card of The Fortress of Nurn wears on the table: the pill of a Storm the Castle side quest and of the quest stage with the cards under them (a count for each seat, never a title of a facedown card; the faceup Power of Mordor card is named), and the hiding of a Storm the Castle
// card's quest points until it is flipped (the number printed on its B side). The engine decided the cards (`cardsUnder`); nothing here changes one. Empty on any other card and in any other scenario. Pure.
import { printedOf } from "../../../rules/core/printed.ts";
import type { CardInstance, ScenarioState } from "../../../rules/core/state.ts";
import { cardsUnder } from "../../../rules/core/zones.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { heldUnder } from "../../../rules/families/mordor/dial.ts";
import type { UnderMark } from "../../cards/card-effects.ts";
import { deckPillSpeech, pillSpeech, pillText, seatWho } from "./nurn-words.ts";

export const NURN = "the-fortress-of-nurn";
/** The four Storm the Castle side quests: the same A side, a different side quest on the B side. */
export const STORMS: ReadonlySet<string> = new Set(["22161", "22162", "22163", "22164"]);
export const STAGES: ReadonlySet<string> = new Set(["22159", "22160"]);

/** Whether the card is a Storm the Castle that still lies on its A side: its B side, quest points included, stays hidden until the flip. */
export function stormHidden(game: ScenarioState, card: CardInstance): boolean {
  return game.scenarioId === NURN && STORMS.has(card.code) && card.face !== "B";
}

/** The seats' counts of the facedown cards under a card, "Player 1 2": solo "you 2" is left out (one seat needs no list). */
function perSeat(game: ScenarioState, held: readonly string[]): string[] {
  if (game.seatCount <= 1) return [];
  return Array.from({ length: game.seatCount }, (_, seat) => `${seatWho(game.seatCount, seat)} ${held.filter((id) => game.cards[id]?.owner === seat).length}`);
}

/** The pill of a Storm the Castle in play or of the quest stage that holds cards, or null. */
export function nurnMark(game: ScenarioState, ctx: ReduceContext, cardId: string): UnderMark | null {
  const card = game.cards[cardId];
  if (game.scenarioId !== NURN || !card) return null;
  const held = heldUnder(game, cardId);
  if (STAGES.has(card.code)) return held.length === 0 ? null : { text: `${held.length} under`, loses: false, speech: deckPillSpeech(held.length, perSeat(game, held)), count: held.length, belowName: true };
  if (!STORMS.has(card.code)) return null;
  const power = cardsUnder(game, cardId).find((id) => game.cards[id]?.owner == null);
  const name = power ? printedOf(ctx.cards, game.cards[power]?.code ?? "").name : null;
  if (held.length === 0 && !power) return null;
  return { text: pillText(held.length, power != null), loses: false, speech: pillSpeech(held.length, perSeat(game, held), name), count: held.length, belowName: true };
}
