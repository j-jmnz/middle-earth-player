// Rules: rr.cost, rr.effects, rr.destroy, rr.the-word-choose (data/rules/entries.json); ledger lines 304130:A:2, 304131:A:2, 304132:A:1, 304140:A:1, 304140:A:2, 304141:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, The twelve caves).
// The discards of the caves' lines. A player chooses which of their own cards to discard when the line leaves a choice (one question at a time, the answer coming back as `focus.chosen`); no question is asked when one card is left to take.
import type { Instruction, InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import { discardDestination } from "../../../core/destroy.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import { livingSeats, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { characters } from "../../../combat/combat.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import type { Focus } from "../../index.ts";

type Cards = ReduceContext["cards"];

/** The allies and attachments the seat controls in play (not the heroes), in the order of the cards. */
export function ownedCards(state: ScenarioState, seat: number, cards: Cards): string[] {
  return (state.seats[seat]?.play ?? []).filter((id) => ["ally", "attachment"].includes(printedOf(cards, state.cards[id]?.code ?? "").type));
}

const discard = (state: ScenarioState, id: string, cards: Cards): ScenarioState => {
  const card = state.cards[id];
  const to = card ? discardDestination(card, printedOf(cards, card.code)) : null;
  return to ? moveCard(state, id, to) : state;
};
const ask = (state: ScenarioState, instruction: Instruction, focus: Focus, steps: EngineStep[], options: readonly string[]): ScenarioState =>
  askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, ruleCause("rr.effects")) }, options);

/** The attachments on a card, in play (a player's attachment lies in `play`, an encounter card attached to it in `attached`; both are on the host's list). */
function attachmentsOn(state: ScenarioState, host: string): string[] {
  return (state.cards[host]?.attachments ?? []).filter((id) => state.cards[id]?.zone === "play" || state.cards[id]?.zone === "attached");
}

/** The attachments on the characters of the seat that has more than `max` of them, whoever controls them: the ones a discard may take. */
function crowded(state: ScenarioState, seat: number, cards: Cards, max: number): string[] {
  return characters(state, seat, cards).filter((host) => attachmentsOn(state, host).length > max).flatMap((host) => attachmentsOn(state, host).filter((id) => state.cards[id]?.controller === seat));
}

/** DiscardCostly: the actor discards the ally or attachment they control with the highest printed cost (`highest`, 304130:A:2) or one with a printed cost of 2 or more (`twoOrMore`, 304141:A:1); they choose among equal ones. Nothing without such a card. */
export function discardCostly(state: ScenarioState, instruction: InstructionOf<"DiscardCostly">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const pool = ownedCards(state, focus.seat, ctx.cards);
  const cost = (id: string): number => printedOf(ctx.cards, state.cards[id]?.code ?? "").cost ?? 0;
  const top = Math.max(0, ...pool.map(cost));
  const options = instruction.which === "highest" ? pool.filter((id) => cost(id) === top) : pool.filter((id) => cost(id) >= 2);
  const [only] = options;
  if (options.length === 0 || !only) return state;
  if (focus.chosen && options.includes(focus.chosen)) return discard(state, focus.chosen, ctx.cards);
  return options.length === 1 ? discard(state, only, ctx.cards) : ask(state, instruction, focus, steps, options);
}

/** RemoveEventsFromGame: every event in the actor's hand and discard pile is removed from the game, none is no failure (304131:A:2). */
export function removeEvents(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  const seat = state.seats[focus.seat];
  if (!seat) return state;
  return [...seat.hand, ...seat.discard].filter((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "event").reduce((next, id) => moveCard(next, id, { zone: "removed" }), state);
}

/** DiscardCharactersUntil: the actor discards characters they control, of their choice one at a time, until they control `max` or fewer (304132:A:1). A discard is not a destruction. */
export function discardCharactersUntil(state: ScenarioState, instruction: InstructionOf<"DiscardCharactersUntil">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  let chosen = focus.chosen;
  for (let guard = 0; guard < 40; guard += 1) {
    const mine = characters(next, focus.seat, ctx.cards);
    if (mine.length <= instruction.max) return next;
    if (chosen && mine.includes(chosen)) {
      next = discard(next, chosen, ctx.cards);
      chosen = undefined;
      continue;
    }
    return ask(next, instruction, focus, steps, mine);
  }
  return next;
}

/** DiscardAttachmentsUntil: the actor discards attachments they control, of their choice one at a time, until no character they control has more than `max` attachments (304140:A:1). */
export function discardAttachmentsUntil(state: ScenarioState, instruction: InstructionOf<"DiscardAttachmentsUntil">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  let chosen = focus.chosen;
  for (let guard = 0; guard < 40; guard += 1) {
    const options = crowded(next, focus.seat, ctx.cards, instruction.max);
    if (options.length === 0) return next;
    if (chosen && options.includes(chosen)) {
      next = discard(next, chosen, ctx.cards);
      chosen = undefined;
      continue;
    }
    return ask(next, instruction, focus, steps, options);
  }
  return next;
}

/** DiscardOneAttachmentEach: from each character the actor controls with an attachment, the actor discards 1 attachment of their choice, whoever controls it, "if able" (304140:A:2). `done` lists the characters already served. */
export function discardOneAttachmentEach(state: ScenarioState, instruction: InstructionOf<"DiscardOneAttachmentEach">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  let chosen = focus.chosen;
  let done = instruction.done ?? [];
  for (let guard = 0; guard < 40; guard += 1) {
    const host = characters(next, focus.seat, ctx.cards).find((id) => !done.includes(id) && attachmentsOn(next, id).length > 0);
    if (!host) return next;
    const options = attachmentsOn(next, host);
    const pick = chosen && options.includes(chosen) ? chosen : options.length === 1 ? options[0] : undefined;
    if (!pick) return ask(next, { ...instruction, done }, focus, steps, options);
    next = discard(next, pick, ctx.cards);
    done = [...done, host];
    chosen = undefined;
  }
  return next;
}

/** Whether this instruction of a Travel line is Small Stream's cost ("each player must discard a card at random from their hand to travel here", 304114:A:1, the field `travelCost` of its record) and a player in the game has no card to discard: the players cannot pay it (rr.travel, rr.cost). */
export function streamTravelUnpayable(state: ScenarioState, instruction: Instruction): boolean {
  return instruction.verb === "DiscardRandomFromHand" && instruction.travelCost === true && livingSeats(state).some((seat) => (state.seats[seat]?.hand.length ?? 0) === 0);
}
