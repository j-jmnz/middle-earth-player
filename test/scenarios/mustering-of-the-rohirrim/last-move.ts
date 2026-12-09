// Rules: rr.reveal; ledger lines 305168:A:2, 305157:A:1 (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Table).
// The last move's line of each intent of a played golden, read from the one play's trail (test/harness/game-kit.ts, `stepsByIntent`): the golden's checks on the Massing reveals use it, so no test plays the game again.
import type { EngineStep } from "../../../src/rules/core/intents.ts";
import { printedOf } from "../../../src/rules/core/printed.ts";
import type { ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";
import { momentsOf } from "../../../src/play/store/outcome.ts";

export type Told = { before: ScenarioState; after: ScenarioState; steps: readonly EngineStep[]; full: ReturnType<typeof momentsOf>["full"]; lean: ReturnType<typeof momentsOf>["lean"] };

/** The full and lean tellings of each intent of a played game: `kept` is the state before the first intent, `trail` the state after each one. */
export function toldBy(kept: ScenarioState, trail: readonly ScenarioState[], stepsBy: readonly (readonly EngineStep[])[], ctx: ReduceContext): Told[] {
  return trail.map((after, at) => {
    const before = at === 0 ? kept : (trail[at - 1] as ScenarioState);
    const steps = stepsBy[at] ?? [];
    const card = (id: string) => printedOf(ctx.cards, after.cards[id]?.code ?? before.cards[id]?.code ?? "").name;
    return { before, after, steps, ...momentsOf(before, after, steps, { card } as never) };
  });
}
