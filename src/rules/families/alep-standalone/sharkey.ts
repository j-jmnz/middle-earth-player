// Rules: alep.sharkey-deck (data/rules/entries.json); ledger lines 500001:A:1, 500007:A:2. The Sharkey deck (the zone `sharkeyDeck`, in `piles`): the set-aside Sharkey treacheries, facedown and shuffled, revealed by the first player one at a time. A card of it that
// leaves play goes back to the bottom of the deck (core/piles.ts DECKS, deckRoute), never to the encounter discard pile.
import type { InstructionOf } from "../../../catalog/boundary.ts";

import type { EngineStep } from "../../core/intents.ts";
import { DECKS, pileOf, shufflePile, topOf, withPile } from "../../core/piles.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { startReveal } from "../../windows/frames.ts";

/** BuildSecondDeck: every set-aside card with the Trait joins the deck, facedown, and the deck is shuffled (alep.sharkey-deck). */
export function buildSecondDeck(state: ScenarioState, instruction: InstructionOf<"BuildSecondDeck">, ctx: ReduceContext): ScenarioState {
  const zone = DECKS[instruction.deck].deck;
  const ids = Object.values(state.cards)
    .filter((card) => card.zone === "setAside" && printedOf(ctx.cards, card.code).traits.includes(instruction.trait))
    .map((card) => card.id);
  const dealt = withPile(state, zone, pileOf(state, zone));
  return shufflePile(ids.reduce((next, id) => updateCard(moveCard(next, id, { zone }), id, { face: "down", controller: null }), dealt), zone);
}

/** RevealFromDeck: the first player reveals the top card of the deck. Nothing with an empty or undealt deck. */
export function revealFromDeck(state: ScenarioState, instruction: InstructionOf<"RevealFromDeck">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const top = topOf(state, DECKS[instruction.deck].deck);
  return top == null ? state : startReveal(state, state.firstPlayer, ctx, steps, top);
}
