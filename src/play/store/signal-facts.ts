// What the live signals need to know of a card (docs/design-system-table.md, Live signals): its printed type for the label of a drag, its name for a prepared answer, and which rows the card menu offers on it. A
// screen has no rules import, so the reads live here. Rules: rr.step-3-2, rr.step-6-4-1 (data/rules/entries.json).
import { printedOf } from "../../rules/core/printed.ts";
import type { ZoneName } from "../../rules/core/state-types.ts";
import type { ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";
import { commitClosed } from "../../rules/quest/commit-once.ts";
import { CARD_PHRASE_IDS, ENEMY_PHRASE_IDS, type CardPhrase } from "../words/online/signals.ts";
import type { Prepared } from "./prepared.ts";

export const typeOfCard = (game: ScenarioState, ctx: ReduceContext, cardId: string): string | null => {
  const card = game.cards[cardId];
  return card ? printedOf(ctx.cards, card.code).type : null;
};

export const nameOfCard = (game: ScenarioState, ctx: ReduceContext, cardId: string): string => {
  const card = game.cards[cardId];
  return card ? printedOf(ctx.cards, card.code).name : cardId;
};

/** The rows of the card menu. `view` and `point` are on every card of the table, and the fixed phrases (`CardPhrase`: four on an enemy, two on a location or a treachery in play, none on the quest card) while the room reads them; the others prepare an answer, on a character of this player's own. */
export type CardRow = "view" | "point" | "defend" | "commit" | "uncommit" | "clear" | CardPhrase;
/** The rows of a menu on a place: Point at it, and Open the pile for a pile. */
export type MenuRow = CardRow | "pointPlace" | "openPile";

/** A character this player controls, in play: a hero or an ally. */
function ownCharacter(game: ScenarioState, ctx: ReduceContext, seat: number, cardId: string): boolean {
  const card = game.cards[cardId];
  if (!card || card.controller !== seat || (card.zone !== "heroes" && card.zone !== "play")) return false;
  const type = printedOf(ctx.cards, card.code).type;
  return type === "hero" || type === "ally";
}

// The zones where an encounter card is on the table (the piles and the quest are not): the phrases "Leave this one" and "I need help here" are said of these.
const ON_TABLE: ReadonlySet<ZoneName> = new Set<ZoneName>(["staging", "seatStaging", "engaged", "activeLocation", "secondActiveLocation", "play", "attached", "shadow"]);

/** The phrases offered on a card: four on an enemy, two on a location or a treachery in play, none on any other card (the quest card, a hero, an ally); none to a spectator or while the room does not read phrases. */
function phraseRowsOf(game: ScenarioState, ctx: ReduceContext, seat: number | null, cardId: string, phrases: boolean): readonly CardPhrase[] {
  const card = game.cards[cardId];
  if (!phrases || seat === null || !card) return [];
  const type = printedOf(ctx.cards, card.code).type;
  if (type === "enemy") return CARD_PHRASE_IDS;
  return (type === "location" || type === "treachery") && ON_TABLE.has(card.zone) ? CARD_PHRASE_IDS.filter((phrase) => !ENEMY_PHRASE_IDS.includes(phrase)) : [];
}

/**
 * The rows for a long press on `cardId`. While the other player decides (`waiting`) a character of this player's own can be prepared: to defend the next attack or to commit to the quest (taken out again when it is in the
 * prepared commit), and a held answer can be cleared. A spectator, and a player whose turn it is, are offered the two rows only.
 */
export function menuRowsOf(game: ScenarioState, ctx: ReduceContext, seat: number | null, cardId: string, waiting: boolean, prepared: Prepared | null, phrases = false): readonly CardRow[] {
  const rows: CardRow[] = ["view", ...phraseRowsOf(game, ctx, seat, cardId, phrases), "point"];
  if (seat === null || !waiting || !ownCharacter(game, ctx, seat, cardId)) return rows;
  rows.push("defend");
  if (prepared?.kind === "commit" && prepared.cardIds.includes(cardId)) rows.push("uncommit");
  // Not once the player's turn to commit is over: the held answer could not be sent (faq.commit-at-once).
  else if (!commitClosed(game, seat)) rows.push("commit");
  if (prepared !== null) rows.push("clear");
  return rows;
}
