// Rules: rr.search, rr.hero-cards, rr.cost (data/rules/entries.json); ledger line 301002:A:1.
//
// "Search your collection for a Creature ally and add it to your hand. For the first round, reduce its cost by 2." (docs/brief.md, Player card readings, 301002:A:1.) The app tracks no collection
// (docs/brief.md): the collection is every deck-legal ally of the card table with the Trait (src/campaign/world.ts loads them when a deck holds the record). The actor chooses one that their deck,
// hand, discard pile and play area hold fewer copies of than the deck allows; it is made in their hand, as a card set aside is by a search of the collection, and costs less for the round.
import type { Instruction } from "../../../catalog/boundary.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { addDiscount, stackingDiscount } from "../costs/discounts.ts";
import type { Focus } from "../index.ts";
import { choose } from "../misc/collection.ts";
import { markPicked } from "../play/refs.ts";

const MOST_COPIES = 3;
// A Setup resolves before round 1 begins (rr.setup), where the state still counts round 0: a cost cut taken there is for the first round.
const FIRST_ROUND = 1;

type TakeAlly = Extract<Instruction, { verb: "TakeAllyFromCollection" }>;

// The copies of a title the seat holds in its deck, hand, discard pile, heroes and play area.
function held(state: ScenarioState, seat: number, name: string, ctx: ReduceContext): number {
  const mine = state.seats[seat];
  if (!mine) return 0;
  return [...mine.deck, ...mine.hand, ...mine.discard, ...mine.play, ...mine.heroes].filter((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").name === name).length;
}

// The ally codes of the card table that fit the search, in code order.
function allyCodes(state: ScenarioState, seat: number, trait: string, ctx: ReduceContext): string[] {
  return [...ctx.cards.values()]
    .filter((printed) => printed.type === "ally" && printed.sphere != null && printed.cost != null && printed.traits.includes(trait) && held(state, seat, printed.name, ctx) < Math.min(MOST_COPIES, printed.deckLimit ?? MOST_COPIES))
    .map((printed) => printed.code)
    .sort();
}

/** TakeAllyFromCollection: the actor chooses the ally (one that fits is taken without asking), it enters their hand, and with `reduceCost` that card alone costs less until the end of the round. */
export function takeAllyFromCollection(state: ScenarioState, instruction: TakeAlly, focus: Focus, ctx: ReduceContext): ScenarioState {
  const seat = focus.seat;
  if (!state.seats[seat] || state.seats[seat]?.eliminated) return state;
  const picked = choose(state, allyCodes(state, seat, instruction.trait, ctx), instruction, focus);
  if (picked.asked || !picked.chosen) return picked.state;
  if (instruction.picked === true) return markPicked(moveCard(picked.state, picked.chosen, { zone: "setAside" }), picked.chosen);
  const next = moveCard(picked.state, picked.chosen, { zone: "hand", seat });
  if (instruction.reduceCost == null) return next;
  return addDiscount(next, stackingDiscount(seat, focus.sourceId, { amount: instruction.reduceCost, until: "used", round: Math.max(FIRST_ROUND, next.round), cardId: picked.chosen }));
}
