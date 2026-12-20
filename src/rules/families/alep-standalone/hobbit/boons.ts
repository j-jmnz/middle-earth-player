// Rules: alep.the-hobbit-boons-area, alep.the-hobbit-letter-b, alep.the-hobbit-earning-a-boon (data/rules/entries.json); ledger lines 503025:A:1, 503002:A:1, 503023:A:1, 503023:A:2. The boons area of The Hobbit: the cards earned lie in it, in play and under nobody's control,
// the Longing for Home burdens are dealt into the players' decks and attach to a hero when they enter a hand or a discard pile.
import type { InstructionOf } from "../../../../catalog/boundary.ts";

import { queueEvent } from "../../../windows/queue.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { shuffleSeatDeck } from "../../deck/moves.ts";

export const LONGING = "503023";

/** The cards in the boons area. */
export const boonsIn = (state: ScenarioState): string[] => Object.values(state.cards).filter((card) => card.zone === "boonsArea").map((card) => card.id);

/** B (503025:A:1): the number of boons in the boons area. */
export const boonCount = (state: ScenarioState): number => boonsIn(state).length;

/** The boons in the boons area with the Trait Title. */
export const titleBoons = (state: ScenarioState, ctx: ReduceContext): string[] => boonsIn(state).filter((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").traits.includes("Title"));

/** EarnBoon (alep.the-hobbit-boons-area): the set-aside boon with the code is added to the boons area, faceup and ready; a Title boon announces `titleBoonEarned`. A boon that is not set aside (one earned already) is not earned twice. */
export function earnBoon(state: ScenarioState, instruction: InstructionOf<"EarnBoon">, ctx: ReduceContext): ScenarioState {
  const id = state.setAside.find((aside) => state.cards[aside]?.code === instruction.code);
  if (id == null) return state;
  const placed = queueEvent(updateCard(moveCard(state, id, { zone: "boonsArea" }), id, { face: "up", controller: null, exhausted: false }), { trigger: "enteredPlay", seat: state.firstPlayer, cardId: id });
  return printedOf(ctx.cards, instruction.code).traits.includes("Title") ? queueEvent(placed, { trigger: "titleBoonEarned", seat: null, subject: id }) : placed;
}

/** DealBurdens (503002:A:1): the set-aside copies of Longing for Home go one at a time to the players, from the first player round the table, and each player shuffles theirs into their deck. */
export function dealBurdens(state: ScenarioState): ScenarioState {
  const copies = state.setAside.filter((id) => state.cards[id]?.code === LONGING);
  const seats = state.seats.flatMap((seat, index) => (seat.eliminated ? [] : [index]));
  const order = [...seats.filter((seat) => seat >= state.firstPlayer), ...seats.filter((seat) => seat < state.firstPlayer)];
  if (order.length === 0) return state;
  let next = state;
  copies.forEach((id, index) => {
    const seat = order[index % order.length] ?? state.firstPlayer;
    next = updateCard(moveCard(next, id, { zone: "deck", seat }), id, { owner: seat, controller: seat, face: "down" });
  });
  return order.reduce((done, seat) => shuffleSeatDeck(done, seat), next);
}
