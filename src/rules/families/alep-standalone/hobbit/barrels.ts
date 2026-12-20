// Rules: alep.the-hobbit-stages, alep.faq-the-hobbit-action-windows (data/rules/entries.json); ledger lines 503005:A:1, 503005:B:1. The barrel tokens of Barrels out of Bond: each player puts 13 on the player cards they control, one at a
// time; a hero other than a Baggins hero needs 2 to stay, an ally or a player attachment needs 1; every barrel token leaves at the next stage. They are no cards: the engine keeps them by card id in `hobbit.barrels`.
import type { InstructionOf } from "../../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import type { Focus } from "../../index.ts";

/** The barrel tokens on a card. */
export const barrelsOn = (state: ScenarioState, id: string): number => state.hobbit?.barrels[id] ?? 0;

/** The player cards the seat controls in play that may hold barrel tokens: its heroes, allies and attachments (a Longing for Home attached counts as an attachment). */
export function barrelHolders(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  return Object.values(state.cards)
    .filter((card) => card.controller === seat && inPlay(card.zone) && (card.zone === "attached" || ["hero", "ally"].includes(printedOf(ctx.cards, card.code).type)))
    .map((card) => card.id);
}

/** Whether the card is one of those 5A discards: a hero that is not a Baggins hero with fewer than 2 barrel tokens, an ally or a player attachment with none. */
export function needsBarrels(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  const card = state.cards[id];
  if (!card || card.controller == null || !inPlay(card.zone)) return false;
  const printed = printedOf(ctx.cards, card.code);
  const held = barrelsOn(state, id);
  if (card.zone === "attached") return card.controller != null && held < 1 && (printed.type === "attachment" || card.asAttachment != null);
  if (printed.type === "hero") return printed.sphere !== "baggins" && held < 2;
  return printed.type === "ally" && held < 1;
}

/** DistributeBarrels (503005:A:1): the acting player puts `amount` barrel tokens on the player cards they control, one token at a time (the answer comes back as `focus.chosen`). */
export function distributeBarrels(state: ScenarioState, instruction: InstructionOf<"DistributeBarrels">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const left = instruction.left ?? instruction.amount;
  const options = barrelHolders(state, focus.seat, ctx);
  if (left <= 0 || options.length === 0) return state;
  if (focus.chosen == null || !options.includes(focus.chosen)) return askTarget(state, { instruction: { ...instruction, left }, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  const held = state.hobbit ?? { riddled: [], poison: {}, barrels: {} };
  const next: ScenarioState = { ...state, hobbit: { ...held, barrels: { ...held.barrels, [focus.chosen]: barrelsOn(state, focus.chosen) + 1 } } };
  return left > 1 ? distributeBarrels(next, { ...instruction, left: left - 1 }, { ...focus, chosen: undefined }, ctx, steps) : next;
}

/** ClearBarrels (503005:B:1): every barrel token leaves the game. */
export function clearBarrels(state: ScenarioState): ScenarioState {
  return state.hobbit == null ? state : { ...state, hobbit: { ...state.hobbit, barrels: {} } };
}
