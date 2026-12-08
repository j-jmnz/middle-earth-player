// Rules: alep.steeds, alep.wild-steeds, rr.in-play-and-out-of-play, rr.first-player (data/rules/entries.json); ledger lines 302052:A:1, 302053:A:1, 302053:A:2, 302059:A:1 to 302063:A:1, 302068:B:1, 302069:B:1.
// The settle sweep of the steeds (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Steeds), run while the table holds `claimsSteeds` (the constant of Wild Steeds): (1) the steeds of a card that left play go to Captured Steeds, those of a quest stage to Wild Steeds (the shared call of
// core/destroy.ts has already sent those of a location explored and an enemy defeated); (2) with nothing resolving, each card in play that prints Steeds X and has not placed them in this stay places them (X, or X for each player in the game), a quest card as the stage that shows its side B;
// (3) each enemy in play that took no steed in this stay takes one from Wild Steeds, the oldest first, and the first player chooses which when Wild Steeds holds fewer steeds than there are enemies. An enemy that moves between the staging area and an engagement is still in play and takes none.
import type { Instruction } from "../../../catalog/boundary.ts";
import { ruleCause } from "../../core/cause.ts";
import { gameReads } from "../../core/game-reads.ts";
import type { EngineStep } from "../../core/intents.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, inPlay, livingSeats } from "../../core/state.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { CAPTURED_STEEDS, WILD_STEEDS, clearNote, enemiesInPlay, moveSteeds, noteCard, received, setSteeds, steedsCard, steedsOn } from "./steeds.ts";

/** The first player chooses the enemy that takes the next steed (the filter `awaitsSteed`: an enemy owed one). */
const CHOOSE_ENEMY: Instruction[] = [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, awaitsSteed: true } }, { verb: "MoveSteeds", from: "wild", to: "picked" }];

/** The steeds of every card that left play move on: a quest card's to Wild Steeds, any other card's to Captured Steeds (302053:A:1, A:2). A steed whose holder is gone with no card to take it stays. */
function orphans(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  let next = state;
  const wild = steedsCard(state, WILD_STEEDS);
  const captured = flagged(state, "table", "capturesLeavers") ? steedsCard(state, CAPTURED_STEEDS) : null;
  for (const modifier of state.modifiers) {
    const holder = modifier.stat === "steeds" ? state.cards[modifier.instanceId] : undefined;
    if (!holder || inPlay(holder.zone)) continue;
    const to = printedOf(ctx.cards, holder.code).type === "quest" ? wild : captured;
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

/** The enemies in play that took no steed in this stay take one each from Wild Steeds, or all are noted when Wild Steeds holds none. Fewer steeds than enemies: the first player chooses (a frame, one steed at a time). */
function entered(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const wild = steedsCard(state, WILD_STEEDS);
  let next = state;
  // An enemy owed a steed in an earlier frame that no longer waits is owed nothing now.
  for (const card of Object.values(state.cards)) if (flagged(next, card.id, "steedDue")) next = clearNote(next, card.id, "steedDue");
  const waiting = enemiesInPlay(next, ctx.cards).filter((id) => !flagged(next, id, "steedTaken"));
  if (wild == null || waiting.length === 0) return next;
  const have = steedsOn(next, wild);
  if (have > 0 && have < waiting.length && waiting.length > 1) {
    const due = waiting.reduce((marked, id) => noteCard(marked, id, "steedDue"), next);
    return pushEffectFrame(due, { frame: "ResolveEffect", sourceId: wild, actor: state.firstPlayer, peril: false, effectId: "302052:enters", instructions: CHOOSE_ENEMY, picked: [], cancel: null, blockCancel: null, cause: ruleCause("alep.wild-steeds") }, steps);
  }
  for (const id of waiting) next = received(moveSteeds(next, wild, id, 1), id);
  return next;
}

/** The settle hook: the sweep of the steeds, in a game whose table holds `claimsSteeds` (Wild Steeds in play); every other game stops at the first check. */
export function steedsSweep(from: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (!gameReads(from, ctx, '"claimsSteeds"') || !flagged(from, "table", "claimsSteeds")) return from;
  const state = orphans(from, ctx);
  if (state.stack.length > 0 || state.lost || state.failure || state.stageCleared || state.seats[state.firstPlayer]?.eliminated) return state;
  return entered(placed(state, ctx), ctx, steps);
}
