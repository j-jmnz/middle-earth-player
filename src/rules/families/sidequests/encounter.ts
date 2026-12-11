// Rules: hrd.encounter-keyword, rr.encounter-deck, rr.reveal, rr.staging, rr.ownership-and-control, rr.in-play-and-out-of-play,
// rr.removed-from-game (data/rules/entries.json). A card with the Encounter keyword is not drawn with the player's deck but set aside
// at the start of the game, a player card effect shuffles it into the encounter deck (Ranger Summons, Flight of the Eagles, Tom
// Bombadillo!), and it is revealed there like an encounter card. The briefing adds the side deck's copies to the deck the setup
// reads (src/campaign/briefing.ts, loadoutOf).
import type { Instruction } from "../../../catalog/boundary.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { effectsOf } from "../../windows/listen.ts";
import type { PrintedCard } from "../../core/printed.ts";
import { queueEvent } from "../../windows/queue.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { shuffleIntoEncounterDeck } from "../../interpret/verbs.ts";
import { moveCard } from "../../core/zones.ts";
import type { Focus } from "../index.ts";
import { lastPickedSeat } from "../play/refs.ts";
import { shuffleIntoTop, shufflesIntoTopFor } from "../eorl/top-shuffle.ts";

// Whether the card prints the Encounter keyword (an `EncounterKeyword` constant).
export function hasEncounterKeyword(ctx: Pick<ReduceContext, "effects">, code: string): boolean {
  return effectsOf(ctx, code).some((effect) => effect.timing === "constant" && effect.instructions.some((instruction) => instruction.verb === "EncounterKeyword"));
}

// Setup: the cards of a player's deck with the Encounter keyword are set aside, still that player's cards (owner), before the deck
// is shuffled and the opening hand is drawn.
export function setAsideEncounterCards(state: ScenarioState, seat: number, ctx: ReduceContext): ScenarioState {
  let next = state;
  for (const id of state.seats[seat]?.deck ?? []) {
    const card = next.cards[id];
    if (!card || !hasEncounterKeyword(ctx, card.code)) continue;
    next = updateCard(moveCard(next, id, { zone: "setAside" }), id, { owner: seat });
  }
  return next;
}

// A revealed card that is a player card (an Encounter-keyword ally or event) and is still in the staging area once its When Revealed
// effects are done is discarded, as a treachery is (rr.treachery-cards).
export function discardsAfterReveal(printed: PrintedCard): boolean {
  return printed.type === "event" || printed.type === "ally";
}

// The set-aside copies of the card a ShuffleSetAsideIntoEncounterDeck names (the seat's own with `own`).
export function copiesAside(state: ScenarioState, instruction: Extract<Instruction, { verb: "ShuffleSetAsideIntoEncounterDeck" }>, seat: number): string[] {
  return state.setAside.filter((id) => {
    const card = state.cards[id];
    return card != null && card.code === instruction.code && (!instruction.own || (card.owner ?? card.controller) === seat);
  });
}

/** A set-aside card with the encounter keyword that `seat` shuffles into the encounter deck: into its top cards while the seat controls Guided by Fate, null when no card says so (the caller shuffles it as usual). */
function shuffleSetAsideIntoTop(state: ScenarioState, id: string, seat: number, ctx: ReduceContext, into?: "top" | "deck"): ScenarioState | null {
  const card = state.cards[id];
  const top = shufflesIntoTopFor(state, seat);
  if (into === "deck" || !card || top === 0 || !hasEncounterKeyword(ctx, card.code)) return null;
  return shuffleIntoTop(state, id, top);
}

// ShuffleSetAsideIntoEncounterDeck: one set-aside copy of the card (every copy with `all`) (the actor's own with `own`) is shuffled into the encounter deck.
export function shuffleSetAside(state: ScenarioState, instruction: Extract<Instruction, { verb: "ShuffleSetAsideIntoEncounterDeck" }>, focus: Focus, ctx: ReduceContext): ScenarioState {
  const matches = copiesAside(state, instruction, focus.seat);
  // `all`: every set-aside copy ("each copy of Great Barrow", 148003:A:1); otherwise the first.
  // Guided by Fate (302051:A:2): the card is shuffled into the top cards of the deck instead, when its controller says so (eorl/top-shuffle.ts).
  return (instruction.all ? matches : matches.slice(0, 1)).reduce((next, id) => shuffleSetAsideIntoTop(next, id, focus.seat, ctx, instruction.into) ?? shuffleIntoEncounterDeck(next, id), state);
}

// TakeRevealedCard: the source card, an Encounter-keyword player card just revealed into the staging area, enters the chosen
// player's play area: ready (or committed to the quest), controlled by that player, and still its owner's card.
export function takeRevealed(state: ScenarioState, instruction: Extract<Instruction, { verb: "TakeRevealedCard" }>, focus: Focus): ScenarioState {
  const card = focus.sourceId ? state.cards[focus.sourceId] : undefined;
  if (!card || card.zone !== "staging") return state;
  const seat = instruction.who === "picked" ? lastPickedSeat(state) : instruction.who === "firstPlayer" ? state.firstPlayer : focus.seat;
  if (seat == null || state.seats[seat]?.eliminated) return state;
  const clock = state.clock + 1;
  let next = moveCard({ ...state, clock }, card.id, { zone: "play", seat });
  next = updateCard(next, card.id, { face: card.face === "B" ? "B" : "up", exhausted: false, committed: instruction.committed === true, enteredPlay: clock });
  return queueEvent(next, { trigger: "enteredPlay", seat, cardId: card.id });
}
