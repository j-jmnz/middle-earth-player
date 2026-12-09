// Rules: alep.wild-steeds, rr.winning-the-game, rr.when, rr.after, rr.response (data/rules/entries.json); ledger line 302070:B:3 (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Morgahk and Shores of Anduin).
// "After Morgahk is destroyed, if there are more steeds on Wild Steeds than on Captured Steeds, the players win the game. Otherwise, the players lose the game." The record of stage 3B that hears Morgahk's destruction sets the table flag `morgahkDown`; this settle step reads it
// once nothing is resolving and no Response window is open (an attack or action window does not hold it: a later attack must not turn the verdict), so a Response "when an enemy is destroyed" (Shores of Anduin) has been used first and its steeds count. It takes the flag off and ends the game by the engine's own marks: the stage cleared (a win) or the game lost.
import { markLoss } from "../../core/eliminate.ts";
import { printedOf } from "../../core/printed.ts";
import { gameReads } from "../../core/game-reads.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { CAPTURED_STEEDS, WILD_STEEDS, steedsCard, steedsOn } from "./steeds.ts";

/** The loss reason of the verdict: the Defeat sheet reads it to say the counts (play/readouts/eorl/steeds.ts). */
export const VERDICT_LOSS = "Morgahk fell with as many steeds captured as free";

const MORGAHK = "302054";
const SHORES = "302055";

/** The comparison of the verdict: the players win only with more steeds on Wild Steeds than on Captured Steeds (a tie loses). */
export const wildAhead = (free: number, taken: number): boolean => free > taken;

/**
 * The verdict if Morgahk were destroyed now (302070:B:3): "win" with Wild Steeds ahead; "lose" with it not ahead and nothing that can change it; "response" when Wild Steeds is not ahead but Shores of Anduin is in the victory display and its Response (optional, rr.response) moves
 * enough steeds from Captured Steeds (as many as Morgahk's printed Threat, at most those it holds) to put Wild Steeds ahead. Every reader of the verdict, the table's warnings included, reads this one.
 */
export function morgahkFallVerdict(state: ScenarioState, ctx: ReduceContext): "win" | "response" | "lose" {
  const wild = steedsCard(state, WILD_STEEDS);
  const captured = steedsCard(state, CAPTURED_STEEDS);
  const free = wild == null ? 0 : steedsOn(state, wild);
  const taken = captured == null ? 0 : steedsOn(state, captured);
  if (wildAhead(free, taken)) return "win";
  const shores = Object.values(state.cards).some((card) => card.code === SHORES && card.zone === "victory");
  const moved = shores ? Math.min(taken, printedOf(ctx.cards, MORGAHK).threat ?? 0) : 0;
  return moved > 0 && wildAhead(free + moved, taken - moved) ? "response" : "lose";
}

/** The settle step of the verdict: the game ends once Morgahk is destroyed and nothing waits to answer it. A game whose records hold no `morgahkDown` stops at the first check. */
export function steedsVerdict(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (!gameReads(state, ctx, '"morgahkDown"') || !flagged(state, "table", "morgahkDown")) return state;
  if (state.stack.length > 0 || state.window?.kind === "response" || (state.pendingEvents?.length ?? 0) > 0 || state.lost || state.stageCleared || state.failure) return state;
  const cleared = { ...state, modifiers: state.modifiers.filter((modifier) => modifier.stat !== "morgahkDown") };
  const wild = steedsCard(cleared, WILD_STEEDS);
  const captured = steedsCard(cleared, CAPTURED_STEEDS);
  const free = wild == null ? 0 : steedsOn(cleared, wild);
  const taken = captured == null ? 0 : steedsOn(cleared, captured);
  return wildAhead(free, taken) ? { ...cleared, stageCleared: true, window: null, pendingAttack: null } : markLoss(cleared, VERDICT_LOSS);
}
