// Rules: alep.bree-landers-deck, alep.bree-landers-player (data/rules/entries.json). The deal of the Bree-landers player: its seat, its deck (the zone `breeLandersDeck`) and what it puts into play.
// A card of the deck is `temporary`: "When a card from the Bree-landers deck leaves play, it is removed from the game." Jack and the objective are not of the deck, and stay unmarked: a card removed from the
// game is never read as having left play (core/eliminate.ts loseWhenLeftPlay), which would undo "if Wolfsbane Jack leaves play, the players lose".
import { pileOf, shufflePile } from "../../../core/piles.ts";
import { printedOf } from "../../../core/printed.ts";
import { emptySeat, updateCard, type ScenarioState, type Seat } from "../../../core/state.ts";
import { moveCard, type Destination } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { BREE_OBJECTIVE, BREE_SET, FANGS_SCENARIO, mirrorThreat, WOLFSBANE_JACK } from "./seat.ts";

/** The extra seat of Fangs in the Dark, after the players' in turn order: in solo it takes the place of the empty second seat. A game of another scenario is left as it is. */
export function dealBreeLanders(state: ScenarioState): ScenarioState {
  if (state.scenarioId !== FANGS_SCENARIO) return state;
  const players = state.seatCount === 1 ? 1 : 2;
  const seats: [Seat, Seat, ...Seat[]] = [state.seats[0], players === 1 ? emptySeat(false) : state.seats[1]];
  if (players === 2) seats.push(emptySeat(false));
  return { ...state, seatCount: players === 1 ? 2 : 3, ally: players, seats };
}

// A card of the Bree-landers goes into its play area, faceup and under its control.
function into(state: ScenarioState, id: string, dest: Destination): ScenarioState {
  return updateCard(moveCard(state, id, dest), id, { face: "up" });
}

const asHero = (state: ScenarioState, id: string): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: id, stat: "heroType", amount: 1, until: "endOfGame" }] });

/** "Cards revealed from the Bree-landers deck are added to the Bree-landers play area, under the Bree-landers player's control." */
export function putBreeLanderIntoPlay(state: ScenarioState, id: string): ScenarioState {
  return state.ally == null ? state : into(state, id, { zone: "play", seat: state.ally });
}

/**
 * "To create the Bree-landers deck, place Wolfsbane Jack and the Bree-landers objective in a separate play area and shuffle the remaining cards from the Bree-landers set into a separate deck."
 * The cards are the set-aside ones the scenario's Setup dealt.
 */
export function createBreeLandersDeck(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (state.ally == null || pileOf(state, "breeLandersDeck").length > 0) return state;
  let next = state;
  for (const id of state.setAside) {
    const code = state.cards[id]?.code ?? "";
    // Jack is no hero by his printed type, so he holds the flag that keeps him among his seat's heroes, as an objective-hero does (hrd.objective-heroes; families/play/sweep.ts).
    if (code === WOLFSBANE_JACK) next = asHero(into(next, id, { zone: "heroes", seat: state.ally }), id);
    else if (code === BREE_OBJECTIVE) next = into(next, id, { zone: "play", seat: state.ally });
    else if (printedOf(ctx.cards, code).encounterSet === BREE_SET) next = updateCard(moveCard(next, id, { zone: "breeLandersDeck" }), id, { face: "down", temporary: true });
  }
  return mirrorThreat(shufflePile(next, "breeLandersDeck"));
}
