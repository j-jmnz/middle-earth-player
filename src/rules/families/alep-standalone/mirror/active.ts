// Rules: alep.the-mirror-of-galadriel-active-location, alep.the-mirror-of-galadriel-retreat (data/rules/entries.json); ledger lines 505019:A:1, 505053:A:3.
// Each player's active location in the one staging area of The Mirror of Galadriel. Seat 0's active location is the first slot of the table (`ScenarioState.activeLocation`), seat 1's the second (`secondActiveLocation`),
// so the code that reads the slots (the quest's progress buffer, an explored location, a pick of "the active location") sees both; "your active location" is the slot of the player. The Travel phase gives each player with no active
// location an opportunity in turn order, and a location a player travels to takes that player's slot.
import { ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { answeringSeat, flagged, inPlay, livingSeats } from "../../../core/state.ts";
import { queueFront } from "../../play/refs.ts";
import { triggerOf } from "./ring.ts";
import { placedOnMain } from "./events.ts";
import { frameScope, resolveAmount } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { putOnStage, questPointsOf } from "../../../quest/quest.ts";
import { stageHoldsSideA } from "../../quest/order.ts";
import { restricted } from "../../../interpret/restrictions.ts";
import { afterProgress } from "../../../quest/stage-reveal.ts";
import type { Focus } from "../../index.ts";
import { placeOn, progressRoom, type Slot } from "../../south/locations.ts";
import type { Instruction } from "../../../../catalog/boundary.ts";
import { pickCandidates } from "../../../interpret/pick.ts";


const SOLDIERS = "505009";

/** The slot that holds the active location of the seat: the first for seat 0, the second for seat 1. */
export const slotOfSeat = (seat: number): Slot => (seat === 0 ? "activeLocation" : "secondActiveLocation");

/** The seat whose active location lies in the slot (the inverse of `slotOfSeat`), or null for a card that is not in an active slot. */
export function seatOfSlot(zone: string): number | null {
  const seats = [0, 1];
  return seats.find((seat) => slotOfSeat(seat) === zone) ?? null;
}

/** The active location of the seat, or null: the player has none. */
export function mirrorActiveOf(state: ScenarioState, seat: number): string | null {
  return state[slotOfSeat(seat)];
}

/** "A player cannot optionally engage a Brigand enemy unless they have an active location" (505042:B:1): the enemy holds `needsActiveToEngage` and the seat has none. */
export function mirrorEngageBarred(state: ScenarioState, enemyId: string, seat: number): boolean {
  return state.mirror != null && mirrorActiveOf(state, seat) == null && flagged(state, enemyId, "needsActiveToEngage");
}

/** Who answers a group spend (Doomed on Clouds Over Pelennor, 505053): the acting seat, or the first player when that seat was eliminated on the way. Only a Mirror game reads it so (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, Encounter readings). */
export function mirrorGroupChooser(state: ScenarioState, seat: number): number {
  return state.mirror ? answeringSeat(state, seat) : seat;
}

/** The slot a location the traveling player travels to takes (its own), or null while the player has an active location. The traveler is the actor of the Travel frame being resolved: a card that frame reveals may give the window to another player. */
export function mirrorFreeSlot(state: ScenarioState): Slot | null {
  const travel = [...state.stack].reverse().find((frame) => frame.frame === "travel");
  const slot = slotOfSeat(travel ? travel.seat : state.activeSeat);
  return state[slot] == null ? slot : null;
}

// The seats in turn order from the first player.
function turnOrder(state: ScenarioState): number[] {
  const count = Math.max(1, state.seatCount);
  return [...livingSeats(state)].sort((left, right) => ((left - state.firstPlayer + count) % count) - ((right - state.firstPlayer + count) % count));
}

// The seats that may still travel: no active location, and no opportunity taken this phase.
function waiting(state: ScenarioState): number[] {
  return turnOrder(state).filter((seat) => mirrorActiveOf(state, seat) == null && !(state.travelDone ?? []).includes(seat));
}

/** Whether a player still has a travel opportunity this phase (the opportunity is over only when the last has had it). */
export function mirrorTravelPending(state: ScenarioState): boolean {
  return state.mirror != null && waiting(state).length > 0;
}

/** The Travel phase of the game: the next player without an active location gets the opportunity; null for a game that is not this scenario's; `done` when no player is left. */
export function mirrorTravelNext(state: ScenarioState): number | "done" | null {
  if (!state.mirror) return null;
  return waiting(state)[0] ?? "done";
}

/** Retreat X: the retreating player's active location takes X progress, the excess (all of it with no active location) goes on the main quest and passes the other players' active locations (the rule, 505053:A:3). */
export function retreat(state: ScenarioState, instruction: Extract<Instruction, { verb: "Retreat" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  if (amount <= 0) return state;
  // "When you would trigger retreat X" (505009:A:2): the Response is offered first, in a frame of its own, and this retreat waits behind it as `offered`.
  if (instruction.offered !== true && state.mirror && Object.values(state.cards).some((card) => card.code === SOLDIERS && card.controller === focus.seat && inPlay(card.zone))) {
    const waiting = queueFront(state, [{ instruction: { ...instruction, offered: true }, seat: focus.seat, chosen: null }]);
    return triggerOf(waiting, focus, ctx, steps, SOLDIERS, "retreatTriggered");
  }
  if (instruction.offered === true && state.mirror) {
    amount = Math.max(0, amount - (state.mirror.retreatCut ?? 0));
    state = { ...state, mirror: { ...state.mirror, retreatCut: 0 } };
    if (amount <= 0) return state;
  }
  const before = steps.length;
  let next = state;
  let rest = amount;
  const active = mirrorActiveOf(state, focus.seat);
  if (active && state.cards[active]) {
    const placed = Math.min(rest, progressRoom(state, active, ctx.cards));
    next = placeOn(state, active, placed, ctx.cards, steps);
    rest -= placed;
  }
  const stageId = next.questStage;
  const stage = stageId ? next.cards[stageId] : undefined;
  if (rest > 0 && stageId && stage && !next.stageCleared) {
    const kept = next.cards[stageId]?.progress ?? 0;
    const canAdvance = (current: ScenarioState): boolean => restricted(current, ctx, "advance").length === 0;
    // A stage that shows side A still, or whose side A When Revealed is resolving, has no quest points yet: they are printed on side B ("X is 10 Per Player", 505008:B:2), whose text does not work until the card flips (rr.step-1-2). The progress waits on it, and the stage takes it in full.
    const points = stageHoldsSideA(next, ctx, stage) ? null : questPointsOf(next, stage, ctx.cards);
    next = putOnStage(next, stageId, rest, points, ctx.cards, steps, canAdvance, ruleCause("alep.the-mirror-of-galadriel-retreat"), { counted: false });
    next = placedOnMain(next, stageId, kept);
  }
  return afterProgress(next, before, ctx, steps);
}

/** A Travel cost the players cannot pay (rr.travel): East Farthing's discard of 2 random cards needs a hand of 2, and Oatbarton Gate's "Return an enemy engaged with you to the staging area" (506073:A:1) needs an enemy engaged with the traveler, so a traveler with none cannot travel there. */
export function mirrorTravelUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string): boolean {
  // East Farthing's "Discard 2 random cards from your hand" (506078:A:1): a traveler with fewer cannot pay it (the cost is paid in full, rr.cost; the same reading as the first player's discard of The East Bight, 01094:A:1).
  if (state.mirror && instruction.verb === "DiscardRandomFromHand" && instruction.who == null && typeof instruction.amount === "number") return (state.seats[state.activeSeat]?.hand.length ?? 0) < instruction.amount;
  if (!state.mirror || instruction.verb !== "Pick" || instruction.pick.type !== "enemy") return false;
  const code = state.cards[locationId]?.code;
  const returns = ctx.effects.some((effect) => effect.cardCode === code && effect.timing === "travel" && effect.instructions.some((other) => other.verb === "ReturnToStaging"));
  return returns && pickCandidates(state, instruction.pick, state.activeSeat, [], locationId, ctx).length === 0;
}
