// Rules: rr.ownership-and-control, rr.search (data/rules/entries.json); ledger line 305159:A:1.
//
// ShuffleHalfAllies: Scattered to the Winds. Each player, in player order, chooses half (rounded up) of the non-objective allies they control and shuffles them into their owner's deck; the attachments of an ally are discarded and its tokens go. The choice is asked one ally at a time as a
// target choice, and the table keeps how many are left to choose in the modifier `halfAlliesLeft` of the acting seat until the player is done (an ally controlled by a player who does not own it goes to the owner's deck).
import type { Instruction, ModifierStat } from "../../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import { inPlay, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { effectData, leavePlay } from "../../encounter/moves.ts";
import { shuffleSeatDeck } from "../../deck/moves.ts";
import type { Focus } from "../../index.ts";

const MARK: ModifierStat = "halfAlliesLeft";

/** The ally cards of the seat that are no objective: in its play area, not attached to another card. */
function alliesOf(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  return (state.seats[seat]?.play ?? []).filter((id) => {
    const card = state.cards[id];
    return card != null && card.host == null && inPlay(card.zone) && printedOf(ctx.cards, card.code).type === "ally";
  });
}

const without = (state: ScenarioState): ScenarioState => ({ ...state, modifiers: state.modifiers.filter((modifier) => modifier.stat !== MARK) });

export function shuffleHalfAllies(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seat = focus.seat;
  const allies = alliesOf(state, seat, ctx);
  const mark = state.modifiers.find((modifier) => modifier.stat === MARK && modifier.instanceId === `seat:${seat}`);
  // A new run of the verb (nothing chosen yet) counts the allies again; an answer to the question goes on with the count the table kept.
  let remaining = focus.chosen != null && mark ? mark.amount : Math.ceil(allies.length / 2);
  let next = without(state);
  let left = allies;
  const take = (id: string): void => {
    const owner = next.cards[id]?.owner ?? seat;
    next = shuffleSeatDeck(moveCard(leavePlay(next, id, ctx, steps), id, { zone: "deck", seat: owner }), owner);
    left = left.filter((other) => other !== id);
    remaining -= 1;
  };
  if (focus.chosen != null && left.includes(focus.chosen)) take(focus.chosen);
  while (remaining > 0 && left.length > 0) {
    // Every ally left is chosen when as many are to be.
    const only = left.length <= remaining ? left[0] : undefined;
    if (only != null) {
      take(only);
      continue;
    }
    if (!effectData(next)) return { ...next, failure: `${instruction.verb} needs a choice, and no effect is asking` };
    const kept: ScenarioState = { ...next, modifiers: [...next.modifiers, { instanceId: `seat:${seat}`, sourceId: "table", stat: MARK, amount: remaining, until: "endOfGame" }] };
    return askTarget(kept, { instruction, seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, left);
  }
  return next;
}
