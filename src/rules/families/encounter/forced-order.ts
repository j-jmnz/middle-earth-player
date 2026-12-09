// Rules: rr.forced (data/rules/entries.json). OrderForced (engine use, windows/triggers.ts): the Forced effects of one event that differ are initiated in the order the first player chooses. The first player picks
// the card whose effects initiate next; they resolve completely before the rest are offered again, so a choice is asked once for each card but the last. What the cards print holds some back (`afterForcedOn`: orderOptions).
import type { Instruction } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { nextInOrder } from "../../windows/in-order.ts";
import { topFrame } from "../../windows/windows.ts";
import { foundOf, orderOptions, pushCounted } from "../../windows/triggers.ts";
import { repeatFirst } from "../eorl/isen/chaos.ts";
import type { Focus } from "../index.ts";
import { effectData } from "./moves.ts";

type OrderForced = Extract<Instruction, { verb: "OrderForced" }>;

/** Whether the open choice is the first player's order of the Forced effects (the words and the tests read it). */
export function asksForcedOrder(state: ScenarioState): boolean {
  const data = topFrame(state)?.data;
  const wait = data?.kind === "effect" ? data.wait : null;
  return state.window?.kind === "choose" && wait?.kind === "target" && wait.item.instruction.verb === "OrderForced";
}

export function orderForced(state: ScenarioState, instruction: OrderForced, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const event = effectData(state)?.orderEvent;
  if (!event) throw new Error("OrderForced lost its event");
  const found = foundOf(state, ctx, instruction.entries);
  // Every card or effect is gone: nothing is left to order.
  if (found.length === 0) return state;
  const repeat = instruction.repeat ?? [];
  // Chaos and Confusion: the one repeat is spent by the first card chosen that bears a candidate; the rest are offered without it.
  const spends = (sourceId: string): boolean => repeat.some((entry) => entry.sourceId === sourceId && found.some((one) => one.instance.id === sourceId && one.effect.id === entry.effectId));
  const next = nextInOrder(state, {
    options: orderOptions(found),
    picked: focus.chosen,
    ask: { instruction, seat: state.firstPlayer, chosen: null },
    // The rest wait in this frame's queue and are offered again once the chosen card's effects have resolved.
    rest: (chosen) => {
      const rest = instruction.entries.filter((entry) => entry.sourceId !== chosen);
      return rest.length > 0 ? { instruction: { verb: "OrderForced", entries: rest, ...(instruction.total != null ? { total: instruction.total } : {}), ...(repeat.length > 0 && !spends(chosen) ? { repeat } : {}) }, seat: state.firstPlayer, chosen: null } : null;
    },
  });
  return next.chosen == null ? next.state : pushCounted(next.state, repeatFirst(found.filter((one) => one.instance.id === next.chosen), repeat), event, ctx, steps);
}
