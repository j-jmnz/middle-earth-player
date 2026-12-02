// Rules: ats.hidden-cards, ats.hidden-cards-turn-faceup, faq.blood-of-gondor-hidden-cards, rr.replacement-effects, rr.damage (data/rules/entries.json); ledger lines 902603:A:1, 902603:A:2, 902604:A:2, 902606:A:1, 902608:A:1.
// The Blood of Gondor Nightmare's hidden-card pieces: the announcements of a hidden turn, a card taken as a hidden card from play and the turn-all-then-retake of Sudden Onslaught.
import type { Instruction } from "../../../../catalog/boundary.ts";

import type { EngineStep } from "../../../core/intents.ts";
import { gameReads } from "../../../core/game-reads.ts";
import { shuffleIds } from "../../../core/seed.ts";
import { livingSeats, updateCard, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import { frameScope, resolveAmount } from "../../../interpret/amounts.ts";
import { printedOf } from "../../../core/printed.ts";
import { patchTop } from "../../../windows/windows.ts";
import { queueEvent } from "../../../windows/queue.ts";
import { effectData, leavePlay } from "../../encounter/moves.ts";
import type { Focus } from "../../index.ts";
import { hiddenIds, takeHidden } from "../hidden.ts";
import { turnHiddenCards } from "../hidden-turn.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/** An enemy turned faceup as a hidden card has engaged `seat`: the enemy hears `hiddenTurned`. Inert unless the game has a record that hears it. */
export function announceTurnedEnemy(state: ScenarioState, ctx: ReduceContext, seat: number, id: string): ScenarioState {
  return gameReads(state, ctx, '"hiddenTurned"') ? queueEvent(state, { trigger: "hiddenTurned", seat, subject: id }) : state;
}

/** A player turned one or more hidden cards faceup with one instruction: every card in play hears `hiddenCardsTurned`. Inert unless the game has a record that hears it. */
export function announceTurnedCards(state: ScenarioState, ctx: ReduceContext, seat: number, turned: number): ScenarioState {
  return turned > 0 && gameReads(state, ctx, '"hiddenCardsTurned"') ? queueEvent(state, { trigger: "hiddenCardsTurned", seat }) : state;
}

/** TakeSourceAsHidden: the source enemy goes facedown into the play area of a player chosen at random, as the last hidden card he holds, with its tokens, shadow cards and attachments gone (902603:A:2). */
export function takeSourceAsHidden(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = focus.sourceId;
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || (card.zone !== "staging" && card.zone !== "engaged")) return state;
  const seats = livingSeats(state);
  const rolled = shuffleIds(seats.map(String), state.seed, state.seedCursor);
  const seat = Number(rolled.ids[0] ?? seats[0]);
  const left = leavePlay({ ...state, seedCursor: rolled.cursor }, id, ctx, steps);
  const order = Math.max(0, ...Object.values(left.cards).map((entry) => entry.hiddenAt ?? 0)) + 1;
  return updateCard(moveCard(left, id, { zone: "setAside" }), id, { face: "down", controller: null, owner: seat, hiddenAt: order, damage: 0, progress: 0 });
}

/** TurnThenTakeHidden: every player turns the hidden cards he holds, then takes as many as he turned (902608:A:1); the cards taken are not turned again. */
export function turnThenTakeHidden(state: ScenarioState, instruction: Verb<"TurnThenTakeHidden">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const counts = livingSeats(state).map((seat) => ({ seat, turned: hiddenIds(state, seat).length }));
  let next = turnHiddenCards(state, { verb: "TurnHiddenCards", who: "eachPlayer", ...(instruction.when ? { when: instruction.when } : {}) }, focus, ctx, steps);
  for (const { seat, turned } of counts) if (turned > 0) next = takeHidden(next, seat, turned, steps);
  return next;
}

/** RemoveHeroesFromQuest: the actor chooses, one at a time, as many of his committed heroes as the amount (at most those he has) and each leaves the quest; each choice is a queued Pick and RemoveFromQuest. */
export function removeHeroesFromQuest(state: ScenarioState, instruction: Verb<"RemoveHeroesFromQuest">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const data = effectData(state);
  if (!data) return state;
  const held = Object.values(state.cards).filter((card) => card.committed === true && card.controller === focus.seat && printedOf(ctx.cards, card.code).type === "hero").length;
  const times = Math.min(held, resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx));
  if (times <= 0) return state;
  const cause = currentCause([], UNATTRIBUTED);
  const pick = { verb: "Pick", pick: { type: "hero", control: "you", committed: true } } as Instruction;
  const remove = { verb: "RemoveFromQuest" } as Instruction;
  const queue = Array.from({ length: times }, () => [pick, remove]).flat().map((item) => ({ instruction: item, seat: focus.seat, chosen: null, cause }));
  return patchTop(state, { data: { ...data, queue: [...queue, ...data.queue] } });
}

/** TakeHiddenCountOf: the actor takes as many hidden cards as the amount says (902607:A:2). */
export function takeHiddenCountOf(state: ScenarioState, instruction: Verb<"TakeHiddenCountOf">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  return state.seats[focus.seat]?.eliminated || amount <= 0 ? state : takeHidden(state, focus.seat, amount, steps);
}
