// Rules: rr.in-play-and-out-of-play, rr.reveal (data/rules/entries.json); ledger lines 22159:A:1, 22161:A:1, 22161:A:2, 22149:A:1 (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Table).
// What a card of The Fortress of Nurn wears on the table: the pill of a Storm the Castle side quest with the cards under it (a count for each seat, never a title of a facedown card; the faceup Power of Mordor card is named), and the hiding of a Storm the Castle
// card's quest points until it is flipped (the number printed on its B side). The engine decided the cards (`cardsUnder`); nothing here changes one. Empty on any other card and in any other scenario. Pure.
import { printedOf } from "../../../rules/core/printed.ts";
import type { CardInstance, ScenarioState } from "../../../rules/core/state.ts";
import { cardsUnder } from "../../../rules/core/zones.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { heldUnder } from "../../../rules/families/mordor/dial.ts";
import type { UnderMark } from "../../cards/card-effects.ts";
import { castleHeldWords, castlePowerWords, pillCount, pillSpeech, pillText, seatWho, stormOrdinal } from "./nurn-words.ts";

export const NURN = "the-fortress-of-nurn";
/** The four Storm the Castle side quests: the same A side, a different side quest on the B side. */
export const STORMS: ReadonlySet<string> = new Set(["22161", "22162", "22163", "22164"]);

/** Whether the card is a Storm the Castle that still lies on its A side: its B side, quest points included, stays hidden until the flip. */
export function stormHidden(game: ScenarioState, card: CardInstance): boolean {
  return game.scenarioId === NURN && STORMS.has(card.code) && card.face !== "B";
}

/** The seats' counts of the facedown cards under a card, "Player 1 2": solo "you 2" is left out (one seat needs no list). */
export function perSeat(game: ScenarioState, held: readonly string[]): string[] {
  if (game.seatCount <= 1) return [];
  return Array.from({ length: game.seatCount }, (_, seat) => `${seatWho(game.seatCount, seat)} ${held.filter((id) => game.cards[id]?.owner === seat).length}`);
}

/** The pill of a Storm the Castle that holds cards or the faceup Power of Mordor card, or null. The cards under the quest deck have no pill: the stage card is too small for one that would not cover its name (the Castles dial says them). */
export function nurnMark(game: ScenarioState, ctx: ReduceContext, cardId: string): UnderMark | null {
  const card = game.cards[cardId];
  if (game.scenarioId !== NURN || !card) return null;
  if (!STORMS.has(card.code)) return null;
  const held = heldUnder(game, cardId);
  const power = cardsUnder(game, cardId).find((id) => game.cards[id]?.owner == null);
  const name = power ? printedOf(ctx.cards, game.cards[power]?.code ?? "").name : null;
  if (held.length === 0 && !power) return null;
  return { text: pillText(held.length, power != null), loses: false, speech: pillSpeech(held.length, perSeat(game, held), name), count: held.length, countText: pillCount(held.length, power != null), belowName: true };
}

/** The place of a Storm the Castle among the four in the staging area, in the order the table draws them (the staging area's order), or null for another card. */
function stormPlace(game: ScenarioState, cardId: string): number | null {
  if (game.scenarioId !== NURN) return null;
  const at = game.staging.filter((id) => STORMS.has(game.cards[id]?.code ?? "")).indexOf(cardId);
  return at < 0 ? null : at;
}

/** A Storm the Castle that lies on its A side, named by its place in the staging area ("2nd Storm the Castle"): the four share a title, and the order of the staging area never tells their B sides apart. Null for any other card, and for one flipped. */
export function stormName(game: ScenarioState, cardId: string, name: string): string | null {
  const card = game.cards[cardId];
  const place = stormPlace(game, cardId);
  return card && place != null && stormHidden(game, card) ? stormOrdinal(place, name) : null;
}

/** The lines the preview of a Storm the Castle adds to its text: each seat's facedown cards under it, and the faceup Power of Mordor card by name. Null for any other card and while nothing lies under it. */
export function nurnDetail(game: ScenarioState, ctx: ReduceContext, cardId: string): string | null {
  const card = game.cards[cardId];
  if (game.scenarioId !== NURN || !card || !STORMS.has(card.code)) return null;
  const held = heldUnder(game, cardId);
  const lines = Array.from({ length: game.seatCount }, (_, seat) => ({ seat, count: held.filter((id) => game.cards[id]?.owner === seat).length })).filter((row) => row.count > 0).map((row) => castleHeldWords(game.seatCount, row.seat, row.count));
  const power = cardsUnder(game, cardId).find((id) => game.cards[id]?.owner == null);
  if (power) lines.push(castlePowerWords(printedOf(ctx.cards, game.cards[power]?.code ?? "").name));
  return lines.length > 0 ? lines.join(" ") : null;
}
