// Rules: alep.steeds, alep.wild-steeds, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 302053:A:1, 302053:A:2, 302059:A:1 to 302063:A:1, 302068:B:1, 302069:B:1.
// The settle sweep of the steeds (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Steeds), run while the table holds `claimsSteeds` (the constant of Wild Steeds): (1) the steeds of a card that left play go to Captured Steeds, those of a quest stage to Wild Steeds (the shared call of
// core/destroy.ts has already sent those of a location explored and an enemy defeated); (2) with nothing resolving, each card in play that prints Steeds X and has not placed them in this stay places them (X, or X for each player in the game), a quest card as the stage that shows its side B.
// The steed an enemy takes when it enters play (302052:A:1) is no sweep: it is a Forced effect of Wild Steeds, ordered with the other Forced effects of the moment (the records of fire-on-the-eastemnet.ts).
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, inPlay, livingSeats } from "../../core/state.ts";
import { gameReads } from "../../core/game-reads.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { CAPTURED_STEEDS, WILD_STEEDS, moveSteeds, noteCard, setSteeds, steedsCard, steedsOn } from "./steeds.ts";


/** The steeds of every card that left play move on: a quest card's to Wild Steeds, any other card's to Captured Steeds (302053:A:1, A:2). A steed whose holder is gone with no card to take it stays. */
function orphans(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  let next = state;
  const wild = steedsCard(state, WILD_STEEDS);
  const captured = steedsCard(state, CAPTURED_STEEDS);
  // An enemy is read by 302053:A:1, a location by 302053:A:2: each line is a table flag of its own.
  const takes = (type: string): boolean => flagged(state, "table", type === "enemy" ? "capturesLeavers" : "capturesLocations");
  for (const modifier of state.modifiers) {
    const holder = modifier.stat === "steeds" ? state.cards[modifier.instanceId] : undefined;
    if (!holder || inPlay(holder.zone)) continue;
    const type = printedOf(ctx.cards, holder.code).type;
    const to = type === "quest" ? wild : takes(type) ? captured : null;
    if (to != null) next = moveSteeds(next, holder.id, to, steedsOn(next, holder.id));
  }
  return next;
}

/** The cards in play that print Steeds X and have not placed them in this stay: the steeds are placed, the card is noted. A quest card is in play as the current stage, which shows its side B. */
function placed(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  let next = state;
  const players = livingSeats(state).length;
  for (const card of Object.values(state.cards)) {
    const printed = printedOf(ctx.cards, card.code);
    if (printed.keywords.steeds == null || !inPlay(card.zone) || flagged(next, card.id, "steedsPlaced")) continue;
    if (printed.type === "quest" && card.zone !== "questStage") continue;
    const amount = printed.keywords.steeds * (printed.keywords.steedsPerPlayer === true ? players : 1);
    next = noteCard(setSteeds(next, card.id, steedsOn(next, card.id) + amount), card.id, "steedsPlaced");
  }
  return next;
}

/** The settle hook: the sweep of the steeds, in a game whose table holds `claimsSteeds` (Wild Steeds in play); every other game stops at the first check. */
export function steedsSweep(from: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (!gameReads(from, ctx, '"claimsSteeds"') || !flagged(from, "table", "claimsSteeds")) return from;
  const state = orphans(from, ctx);
  if (state.stack.length > 0 || state.lost || state.failure || state.stageCleared || state.seats[state.firstPlayer]?.eliminated) return state;
  return placed(state, ctx);
}
