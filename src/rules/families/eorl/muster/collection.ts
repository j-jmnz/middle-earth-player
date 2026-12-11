// Rules: rr.search, rr.deckbuilding, rr.hero-cards (data/rules/entries.json); ledger line 305154:A:2.
//
// "Search your collection for an attachment. If no copy of that attachment was in your deck during setup, add it to your hand." (docs/brief.md, Mustering of the Rohirrim player card readings). The app tracks no collection
// (docs/brief.md): the collection is every deck-legal player attachment of the card table (src/campaign/world.ts loads them when a deck holds the record), with no boon, treasure or encounter card, in a campaign game
// and a standalone one (ALeP FAQ 3.332; a boon's kind is in `campaignKind`). The actor chooses one; it is made in their hand when its title was not in their own deck or opening hand at setup (`setupDecks`, kept only
// in a game with the record), and otherwise it is no part of the game.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { gameReads } from "../../../core/game-reads.ts";
import { isPlayerCard, printedOf, type PrintedCard } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import type { Focus } from "../../index.ts";
import { choose } from "../../misc/collection.ts";

// The attachment codes of the card table the search offers, in code order: a player card, with a resource icon, no boon (a campaign card; ALeP FAQ 3.332).
function attachmentCodes(ctx: ReduceContext): string[] {
  const fits = (printed: PrintedCard): boolean => printed.type === "attachment" && printed.sphere != null && printed.campaignKind == null && isPlayerCard(printed);
  return [...ctx.cards.values()].filter(fits).map((printed) => printed.code).sort();
}

// Whether a card with this title was in the seat's deck or opening hand at setup (`recordSetupDecks` keeps them in every game that holds the verb).
function wasInSetupDeck(state: ScenarioState, seat: number, name: string, ctx: ReduceContext): boolean {
  return state.setupDecks?.[seat]?.some((code) => printedOf(ctx.cards, code).name === name) ?? false;
}

/** TakeAttachmentFromCollection: the actor chooses an attachment (one that fits is taken without asking); it enters their hand when no copy of its title was in their deck during setup, else it leaves the game with the other candidates. */
export function takeAttachmentFromCollection(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext): ScenarioState {
  const seat = focus.seat;
  if (!state.seats[seat] || state.seats[seat]?.eliminated) return state;
  const picked = choose(state, attachmentCodes(ctx), instruction, focus);
  if (picked.asked || !picked.chosen) return picked.state;
  const card = picked.state.cards[picked.chosen];
  if (!card) return picked.state;
  return wasInSetupDeck(picked.state, seat, printedOf(ctx.cards, card.code).name, ctx) ? moveCard(picked.state, picked.chosen, { zone: "removed" }) : moveCard(picked.state, picked.chosen, { zone: "hand", seat });
}

/** Setup: the codes of each seat's deck, opening hand and the cards of its deck already in its play area (an attachment placed on a hero, a contract), kept when a card of the game searches the collection by what the deck held. */
export function recordSetupDecks(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (!gameReads(state, ctx, '"verb":"TakeAttachmentFromCollection"')) return state;
  const fromDeck = (seat: number): string[] => Object.values(state.cards).filter((card) => (card.owner ?? card.controller) === seat && (card.zone === "deck" || card.zone === "hand" || card.zone === "play" || card.zone === "attached")).map((card) => card.code);
  return { ...state, setupDecks: Array.from({ length: state.seatCount }, (_, seat) => fromDeck(seat)) };
}
