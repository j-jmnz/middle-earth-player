// Rules: dcce.sailing-tests, dcce.heading (data/rules/entries.json); ledger lines 905309:A:1, 905402:A:2, 905402:A:3, 905404:A:1, 905404:A:2 (docs/scenarios/dream-chaser/the-city-of-corsairs.md, Nightmare). What the Nightmare cards hear of a Sailing test beyond the successes: the
// characters committed to it (`sea.committed`, kept until the next test, for "each ally he or she committed to that test"), an ally committed (`committedAllyToSailing`), a shift on-course (`shiftedOnCourse`, and `sailingShifted` for a shift a success symbol allows), and the
// cards looked at, heard before the symbols are counted (`sailingLooked`: the test waits at step "forced" while their Forced effects resolve, then counts the symbols as step 4 does). Every event is queued only in a game with a record that hears it.
import type { Effect } from "../../../catalog/boundary.ts";

import type { ReduceContext } from "../../interpret/interpret.ts";
import { gameReads, gameReadsNode } from "../../core/game-reads.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { queueEvent } from "../../windows/queue.ts";
import { effectsOf } from "../../windows/listen.ts";
import { headingIs } from "./heading.ts";
import { tester } from "./sailing-legal.ts";

type Trigger = "committedAllyToSailing" | "shiftedOnCourse" | "sailingShifted" | "sailingLooked";

const hears = (state: ScenarioState, ctx: ReduceContext, trigger: Trigger): boolean => gameReads(state, ctx, `"trigger":"${trigger}"`);

/** The characters committed to this test are kept (the Forced effect of a card discarded by the test reads the allies among them); an ally committed, a ship objective too, is announced once for the commitment. */
export function noteCommitted(state: ScenarioState, ids: readonly string[], ctx: ReduceContext): ScenarioState {
  if (!state.sea) return state;
  // Kept only in a game with a record that reads it, so no other game's state changes.
  const reads = gameReadsNode(state, ctx, "sailingCommitted", (node) => node.sailingAllies != null || node.verb === "DamageSailors" || (node.kind === "ship" && node.committed === true));
  const kept: ScenarioState = reads ? { ...state, sea: { ...state.sea, committed: [...ids] } } : state;
  const ally = ids.some((id) => state.cards[id]?.zone !== "heroes");
  return ally && hears(kept, ctx, "committedAllyToSailing") ? queueEvent(kept, { trigger: "committedAllyToSailing", seat: tester(kept) }) : kept;
}

/** The heading shifted on-course (by a success symbol of a Sailing test, `sailing`, or by an effect): the Forced effects that hear it answer. */
export function announceShift(state: ScenarioState, ctx: ReduceContext, sailing: boolean): ScenarioState {
  let next = state;
  if (hears(next, ctx, "shiftedOnCourse")) next = queueEvent(next, { trigger: "shiftedOnCourse", seat: tester(next) });
  if (sailing && hears(next, ctx, "sailingShifted")) next = queueEvent(next, { trigger: "sailingShifted", seat: tester(next) });
  return next;
}

const hearsLooked = (effect: Effect): boolean => effect.timing === "forced" && effect.trigger === "sailingLooked";

/** The test looked at these cards: a card whose record hears `sailingLooked` is told before the symbols are counted, and the test waits for those effects (null when no card of them hears it). */
export function holdForLooked(state: ScenarioState, looked: readonly string[], ctx: ReduceContext): ScenarioState | null {
  const heard = looked.filter((id) => effectsOf(ctx, state.cards[id]?.code ?? "").some(hearsLooked));
  if (heard.length === 0 || !state.sea) return null;
  const waiting: ScenarioState = { ...state, sea: { ...state.sea, sailing: { step: "forced", looked } }, window: null, passed: [] };
  return heard.reduce((next, id) => queueEvent(next, { trigger: "sailingLooked", seat: tester(next), subject: id }), waiting);
}

/** Whether the heading is on-course already (nothing to shift to). */
export const onCourse = (state: ScenarioState): boolean => headingIs(state, "onCourse");

/** The allies a seat committed to the latest Sailing test, ship objectives included (the amount `sailingAllies`). */
export function committedAllies(state: ScenarioState, seat: number, ctx: ReduceContext): number {
  return (state.sea?.committed ?? []).filter((id) => {
    const card = state.cards[id];
    if (!card || card.zone === "heroes" || card.controller !== seat) return false;
    const printed = printedOf(ctx.cards, card.code);
    return printed.type === "ally" || printed.ship === "objective";
  }).length;
}
