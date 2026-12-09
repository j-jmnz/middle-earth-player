// The replay that gives a finished game's play facts (play-facts.ts), in slices. It plays the game's intents again through the reducer from its opening, as
// `replay` does (replay.ts), and hands each to the fold; it reads the game and changes nothing of it, so an Undo, the engine version and every golden stay as they
// are. A slice runs for a few milliseconds and stops, so the screen that asks for it keeps its frames (docs/architecture.md, Performance). Pure: the caller
// schedules the slices and keeps the result.
import { reduce, type PlayerIntent, type ReduceContext, type ScenarioState, type StartScenario } from "../../rules/engine/reduce.ts";

import { factsFold, type PlayFacts } from "./play-facts.ts";
import { openingOf, type ActiveScenario } from "../replay.ts";

export type FactsJob = {
  /** Replays intents until `budgetMs` has passed or none are left, and says whether the replay is over. A budget of Infinity runs it to the end. */
  advance: (budgetMs: number, now?: () => number) => boolean;
  /** The facts once the replay is over; null while it is not, and for a game whose intent the reducer now refuses (the facts are then none, never part of a game). */
  facts: () => PlayFacts | null;
};

/** A job over `intents` played from `base`, under the game's context (its printed cards and records). */
export function factsJob(base: ScenarioState, intents: readonly PlayerIntent[], ctx: ReduceContext): FactsJob {
  const fold = factsFold(ctx.cards);
  let state = base;
  let at = 0;
  let failed = false;
  const over = (): boolean => failed || at >= intents.length;
  return {
    advance(budgetMs, now = () => performance.now()) {
      const until = now() + budgetMs;
      while (!over()) {
        const intent = intents[at];
        if (!intent) break;
        const result = reduce(state, intent, ctx);
        if (!result.ok) {
          failed = true;
          break;
        }
        fold.observe(state, result.state, result.steps, intent);
        state = result.state;
        at += 1;
        if (now() >= until) break;
      }
      return over();
    },
    facts: () => (over() && !failed ? fold.facts() : null),
  };
}

/**
 * The job for a game's open scenario: its intents played from its opening (`startOf` builds the start for its seed). Null when there is no opening to play from,
 * and for a game that was rebased onto a checkpoint (`from`): its earlier moves are not in `intents`, so its facts would be only a part of the game's.
 */
export function factsJobOf(active: Pick<ActiveScenario, "intents" | "from" | "seed">, startOf: ((seed: number) => StartScenario) | null, ctx: ReduceContext): FactsJob | null {
  if (active.from) return null;
  const opening = openingOf(active, startOf, ctx);
  return "reason" in opening ? null : factsJob(opening.base, active.intents, ctx);
}
