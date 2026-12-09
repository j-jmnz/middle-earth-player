// Rules: rr.constant-ability, rr.engaged (data/rules/entries.json); ledger line 305145:B:1, alep.faq-305145.
// "If you are not engaged with an enemy, flip Osbera": a constant that is always active, so the settle sweep flips the card the moment its controller has no enemy engaged, with no choice and no cost.
// The sweep stops at its first check in a game that holds no record with the marker `FlipWhenUnengaged`.
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { constantInstructions } from "../../../interpret/constant-records.ts";
import { engagedAs } from "../../../core/engaged.ts";
import { gameReads } from "../../../core/game-reads.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flipCard } from "../../sidequests/contract.ts";

// A staging enemy considered engaged with the seat counts as engaged (rr.engaged: the Watcher in the Water).
function consideredEngaged(state: ScenarioState, seat: number): boolean {
  return Object.values(state.cards).some((card) => card.zone === "staging" && engagedAs(state, card.id, "you", seat));
}

/** The cards whose constant `FlipWhenUnengaged` holds (the side that carries it is face up) and whose controller has no enemy engaged flip over, one pass; a flipped card no longer holds the record, so the sweep ends. */
export function flipUnengaged(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (!gameReads(state, ctx, '"verb":"FlipWhenUnengaged"')) return state;
  let next = state;
  for (const { source, instruction } of constantInstructions(state, ctx)) {
    if (instruction.verb !== "FlipWhenUnengaged" || source.controller == null) continue;
    if ((state.seats[source.controller]?.engaged.length ?? 0) > 0 || consideredEngaged(state, source.controller)) continue;
    next = flipCard(next, source.id);
  }
  return next;
}
