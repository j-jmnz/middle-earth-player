// Rules: alep.the-mirror-of-galadriel-retreat (data/rules/entries.json); ledger lines 505025:B:2, 505027:B:1.
// The replacements of the Commanders: a player that would remove a time counter from the quest through an Orc card's effect retreats 2 instead (Zaca, flag `retreatForOrcTime`), and one that would remove progress from the main quest through a
// Harad enemy's effect retreats by the same amount instead (The Southron Champion, flag `retreatForHaradProgress`). Both hold in play and in the victory display, where their records set the flags.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { modifierActive } from "../../../core/state.ts";
import { frameScope, resolveAmount } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { retreat } from "./active.ts";

const held = (state: ScenarioState, flag: string): boolean => state.modifiers.some((modifier) => modifier.stat === flag && modifier.amount > 0 && modifierActive(state, modifier));

/** The state after the instruction is replaced by a Retreat, or null when no replacement applies (the caller runs the instruction as usual). Reads `state.mirror` first, so a game of another scenario never goes past it. */
export function mirrorReplace(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  if (!state.mirror || !focus.sourceId) return null;
  const source = state.cards[focus.sourceId];
  if (!source) return null;
  const printed = printedOf(ctx.cards, source.code);
  if (instruction.verb === "RemoveTimeCounters" && instruction.target == null && held(state, "retreatForOrcTime") && printed.traits?.includes("Orc")) return retreat(state, { verb: "Retreat", amount: 2 }, focus, ctx, steps);
  // An Orc card that removes a counter from the current quest by name (Orc Hunter's "remove 1 time counter from the current quest") is replaced as well, while the stage holds a counter to remove.
  if (instruction.verb === "RemoveTimeFromQuest" && held(state, "retreatForOrcTime") && printed.traits?.includes("Orc") && (state.cards[state.questStage ?? ""]?.resources ?? 0) > 0) return retreat(state, { verb: "Retreat", amount: 2 }, focus, ctx, steps);
  if (instruction.verb === "RemoveProgressFromQuest" && held(state, "retreatForHaradProgress") && printed.type === "enemy" && printed.traits?.includes("Harad")) {
    return retreat(state, { verb: "Retreat", amount: resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx) }, focus, ctx, steps);
  }
  return null;
}
